import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { AuditService } from "../../audit/audit.service";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
import { CreateImportDto } from "./dto/imports.dto";
import { M1MediaAdapter } from "../integrations/m1-media.adapter";
import { M2TaxonomyAdapter } from "../integrations/m2-taxonomy.adapter";
import { DIFFICULTY_LEVELS } from "../common/enums/difficulty-level.enum";
import { QUESTION_TYPES } from "../common/enums/question-type.enum";
import ExcelJS from "exceljs";

const sourceTypes = [
  "ORIGINAL",
  "PREVIOUS_YEAR_PAPER",
  "REFERENCE_BOOK",
  "OFFICIAL_EXAM",
  "FACULTY_CREATED",
  "INSTITUTION_CREATED",
  "OTHER",
] as const;

/** Stages, validates, previews, and commits bulk question imports. */
@Injectable()
export class QuestionImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: M1MediaAdapter,
    private readonly taxonomy: M2TaxonomyAdapter,
  ) {}
  templates() {
    return {
      data: {
        formats: ["CSV", "XLSX", "JSON"],
        fields: ["question_type", "primary_language", "difficulty", "source_type", "languages", "classifications"],
      },
    };
  }
  /** Creates an idempotent import job from supplied rows or a shared media asset. */
  async create(dto: CreateImportDto, actor: InternalPrincipal, requestId: string) {
    await this.media.requireAvailable(dto.file_media_id);
    const rows = dto.rows?.map((row) => row.raw_data) ?? (await this.parseFile(dto.file_media_id, dto.import_format));
    if (rows.length > 10000)
      throw new ConflictException({ code: "IMPORT_ROW_LIMIT_EXCEEDED", message: "An import cannot contain more than 10,000 rows." });
    try {
      const job = await this.prisma.questionBankImportJob.create({
        data: {
          fileMediaId: dto.file_media_id,
          fileName: dto.file_name,
          importFormat: dto.import_format,
          idempotencyKey: dto.idempotency_key,
          initiatedBy: actor.id,
          totalRows: rows.length,
          records: rows.length
            ? { create: rows.map((row, index) => ({ rowNumber: index + 1, rawData: row as Prisma.InputJsonValue })) }
            : undefined,
        },
      });
      await this.audit.record({
        actorUserId: actor.id,
        action: "QUESTION_IMPORT_STARTED",
        resourceType: "question_import",
        resourceId: job.id,
        requestId,
        result: "SUCCESS",
      });
      return { data: job };
    } catch (error: unknown) {
      if ((error as { code?: unknown }).code === "P2002") {
        const existing = await this.prisma.questionBankImportJob.findUnique({ where: { idempotencyKey: dto.idempotency_key } });
        return { data: existing, meta: { idempotent_replay: true } };
      }
      throw error;
    }
  }
  async list() {
    return { data: await this.prisma.questionBankImportJob.findMany({ orderBy: { createdAt: "desc" } }) };
  }
  async get(id: string) {
    return { data: await this.job(id) };
  }
  /** Validates staged records and marks the job ready or reports row-level errors. */
  async validate(id: string, actor: InternalPrincipal, requestId: string) {
    const job = await this.job(id);
    if (["COMPLETED", "IMPORTING"].includes(job.status))
      throw new ConflictException({ code: "QUESTION_IMPORT_ALREADY_CONFIRMED", message: "This import can no longer be validated." });
    const rows = await this.prisma.questionBankImportStagingRecord.findMany({ where: { importJobId: id }, orderBy: { rowNumber: "asc" } });
    let valid = 0;
    let invalid = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const row of rows) {
        const issues = this.issues(row.rawData);
        const data = row.rawData as Record<string, unknown>;
        if (!issues.length) {
          try {
            await this.taxonomy.validateClassifications(
              data.classifications as Parameters<M2TaxonomyAdapter["validateClassifications"]>[0],
            );
            await Promise.all(
              ((data.media_references as { media_asset_id: string }[] | undefined) ?? []).map((item) =>
                this.media.requireAvailable(item.media_asset_id),
              ),
            );
          } catch (error: unknown) {
            issues.push(error instanceof Error ? error.message : "Referenced taxonomy or media is unavailable.");
          }
        }
        if (issues.length) {
          invalid++;
          await tx.questionBankImportStagingRecord.update({
            where: { id: row.id },
            data: { validationStatus: "INVALID", errorsJson: issues as Prisma.InputJsonValue },
          });
        } else {
          valid++;
          await tx.questionBankImportStagingRecord.update({
            where: { id: row.id },
            data: { validationStatus: "VALID", normalizedData: row.rawData as Prisma.InputJsonValue, errorsJson: Prisma.JsonNull },
          });
        }
      }
      await tx.questionBankImportJob.update({
        where: { id },
        data: {
          status: invalid ? "VALIDATION_FAILED" : "PREVIEW_READY",
          validRows: valid,
          invalidRows: invalid,
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });
    });
    await this.audit.record({
      actorUserId: actor.id,
      action: "QUESTION_IMPORT_VALIDATED",
      resourceType: "question_import",
      resourceId: id,
      requestId,
      result: "SUCCESS",
      metadata: { valid_rows: valid, invalid_rows: invalid },
    });
    return this.get(id);
  }
  async errors(id: string) {
    await this.job(id);
    return {
      data: await this.prisma.questionBankImportStagingRecord.findMany({
        where: { importJobId: id, validationStatus: "INVALID" },
        orderBy: { rowNumber: "asc" },
      }),
    };
  }
  async preview(id: string) {
    await this.job(id);
    return {
      data: await this.prisma.questionBankImportStagingRecord.findMany({
        where: { importJobId: id },
        orderBy: { rowNumber: "asc" },
        take: 100,
      }),
    };
  }
  /** Imports valid staged records atomically and records the completion audit event. */
  async confirm(id: string, actor: InternalPrincipal, requestId: string) {
    const job = await this.job(id);
    if (job.status !== "PREVIEW_READY")
      throw new ConflictException({
        code: "QUESTION_IMPORT_VALIDATION_FAILED",
        message: "Validate the import successfully before confirmation.",
      });
    const rows = await this.prisma.questionBankImportStagingRecord.findMany({
      where: { importJobId: id, validationStatus: "VALID" },
      orderBy: { rowNumber: "asc" },
    });
    let created = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const row of rows) {
        const data = row.normalizedData as Record<string, unknown>;
        const tags = Array.isArray(data.tag_ids)
          ? data.tag_ids.map(String)
          : typeof data.tags === "string"
            ? data.tags
                .split(",")
                .map((tag) => tag.trim().toLocaleLowerCase("en-US"))
                .filter(Boolean)
            : [];
        const tagRecords = tags.length
          ? await tx.questionBankTag.findMany({
              where: { active: true, OR: [{ id: { in: tags } }, { normalizedName: { in: tags } }] },
            })
          : [];
        if (tagRecords.length !== new Set(tags).size) {
          throw new ConflictException({
            code: "QUESTION_IMPORT_TAGS_CHANGED",
            message: "A tag used by this import is no longer active. Revalidate the import before confirming it.",
          });
        }
        const [sequence] = await tx.$queryRaw<{ value: bigint }[]>`SELECT nextval('question_bank.question_code_seq') AS value`;
        const question = await tx.questionBankQuestion.create({
          data: { questionCode: `QBM-${sequence!.value.toString().padStart(6, "0")}`, createdBy: actor.id, updatedBy: actor.id },
        });
        const version = await tx.questionBankVersion.create({
          data: {
            questionId: question.id,
            versionNumber: 1,
            questionType: String(data.question_type),
            defaultLanguage: String(data.primary_language),
            difficulty: String(data.difficulty),
            cognitiveLevel: typeof data.cognitive_level === "string" ? data.cognitive_level : null,
            sourceType: String(data.source_type),
            sourceReference: typeof data.source_reference === "string" ? data.source_reference : null,
            questionYear: typeof data.question_year === "number" ? data.question_year : null,
            defaultMarks: typeof data.default_marks === "number" ? data.default_marks : 1,
            defaultNegativeMarks: typeof data.default_negative_marks === "number" ? data.default_negative_marks : 0,
            createdBy: actor.id,
            updatedBy: actor.id,
            languages: {
              create: (data.languages as Record<string, unknown>[]).map((item) => ({
                languageCode: String(item.language_code),
                stem: item.stem as Prisma.InputJsonValue,
                options: item.options as Prisma.InputJsonValue | undefined,
                answer: item.answer as Prisma.InputJsonValue | undefined,
                explanation: item.explanation as Prisma.InputJsonValue | undefined,
                solution: item.solution as Prisma.InputJsonValue | undefined,
              })),
            },
            classifications: {
              create: (data.classifications as Record<string, unknown>[]).map((item, index) => ({
                examId: String(item.exam_id),
                examCycleId: typeof item.exam_cycle_id === "string" ? item.exam_cycle_id : null,
                subjectId: String(item.subject_id),
                topicId: String(item.topic_id),
                chapterId: typeof item.chapter_id === "string" ? item.chapter_id : null,
                isPrimary: typeof item.is_primary === "boolean" ? item.is_primary : index === 0,
              })),
            },
            mediaReferences: Array.isArray(data.media_references)
              ? {
                  create: (data.media_references as Record<string, unknown>[]).map((item) => ({
                    mediaAssetId: String(item.media_asset_id),
                    placement: typeof item.placement === "string" ? item.placement : "QUESTION",
                    alternativeText: typeof item.alternative_text === "string" ? item.alternative_text : null,
                    displayOrder: typeof item.display_order === "number" ? item.display_order : 0,
                  })),
                }
              : undefined,
          },
        });
        await tx.questionBankQuestion.update({ where: { id: question.id }, data: { currentWorkingVersionId: version.id } });
        if (tags.length) {
          await tx.questionBankTagMapping.createMany({ data: tagRecords.map((tag) => ({ questionVersionId: version.id, tagId: tag.id })) });
        }
        await tx.questionBankImportStagingRecord.update({
          where: { id: row.id },
          data: { validationStatus: "IMPORTED", createdQuestionId: question.id },
        });
        created++;
      }
      await tx.questionBankImportJob.update({
        where: { id },
        data: { status: "COMPLETED", createdQuestions: created, completedAt: new Date() },
      });
    });
    await this.audit.record({
      actorUserId: actor.id,
      action: "QUESTION_IMPORT_CONFIRMED",
      resourceType: "question_import",
      resourceId: id,
      requestId,
      result: "SUCCESS",
      metadata: { created_questions: created },
    });
    return this.get(id);
  }
  async retry(id: string, actor: InternalPrincipal, requestId: string) {
    const job = await this.job(id);
    if (job.status !== "VALIDATION_FAILED")
      throw new ConflictException({ code: "QUESTION_IMPORT_RETRY_NOT_ALLOWED", message: "Only failed import validation can be retried." });
    await this.prisma.questionBankImportJob.update({
      where: { id },
      data: { status: "UPLOADED", validRows: 0, invalidRows: 0, completedAt: null },
    });
    await this.prisma.questionBankImportStagingRecord.updateMany({
      where: { importJobId: id, validationStatus: "INVALID" },
      data: { validationStatus: "PENDING", errorsJson: Prisma.JsonNull },
    });
    await this.audit.record({
      actorUserId: actor.id,
      action: "QUESTION_IMPORT_RETRIED",
      resourceType: "question_import",
      resourceId: id,
      requestId,
      result: "SUCCESS",
    });
    return this.get(id);
  }
  private async job(id: string) {
    const job = await this.prisma.questionBankImportJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException({ code: "QUESTION_IMPORT_JOB_NOT_FOUND", message: "The import job was not found." });
    return job;
  }
  private issues(data: unknown) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return ["Each import row must be an object"];
    const row = data as Record<string, unknown>;
    const issues: string[] = [];
    if (!QUESTION_TYPES.includes(row.question_type as (typeof QUESTION_TYPES)[number])) issues.push("question_type is invalid");
    if (typeof row.primary_language !== "string" || !/^[a-z]{2,3}-[A-Z]{2}$/.test(row.primary_language))
      issues.push("primary_language must be a locale such as en-IN");
    if (!DIFFICULTY_LEVELS.includes(row.difficulty as (typeof DIFFICULTY_LEVELS)[number])) issues.push("difficulty is invalid");
    if (!sourceTypes.includes(row.source_type as (typeof sourceTypes)[number])) issues.push("source_type is invalid");
    if (!Array.isArray(row.languages) || row.languages.length === 0) issues.push("languages must contain at least one language variant");
    if (!Array.isArray(row.classifications) || row.classifications.length === 0)
      issues.push("classifications must contain at least one M2 taxonomy classification");
    if (Array.isArray(row.languages)) {
      const languageCodes = new Set<string>();
      if (!row.languages.some((item) => (item as Record<string, unknown>)?.language_code === row.primary_language))
        issues.push("The primary language must be included in languages");
      for (const [index, item] of row.languages.entries()) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          issues.push(`languages[${index}] must be an object`);
          continue;
        }
        const language = item as Record<string, unknown>;
        if (typeof language.language_code !== "string" || !/^[a-z]{2,3}-[A-Z]{2}$/.test(language.language_code))
          issues.push(`languages[${index}].language_code is invalid`);
        else if (languageCodes.has(language.language_code)) issues.push(`languages[${index}].language_code is duplicated`);
        else languageCodes.add(language.language_code);
        if (!language.stem || typeof language.stem !== "object" || Array.isArray(language.stem))
          issues.push(`languages[${index}].stem must be an object`);
        const options = Array.isArray(language.options)
          ? (language.options.filter((option) => Boolean(option) && typeof option === "object") as Record<string, unknown>[])
          : [];
        const answer = language.answer as Record<string, unknown> | undefined;
        const optionKeys = options.map((option) => String(option.key ?? option.optionKey ?? ""));
        if (["MCQ_SINGLE", "MCQ_MULTIPLE", "ASSERTION_REASON"].includes(String(row.question_type))) {
          const correct = Array.isArray(answer?.correctOptionKeys) ? answer.correctOptionKeys.map(String) : [];
          if (options.length < 2) issues.push(`languages[${index}] requires at least two answer options`);
          if (["MCQ_SINGLE", "ASSERTION_REASON"].includes(String(row.question_type)) && correct.length !== 1)
            issues.push(`languages[${index}] requires exactly one correct option`);
          if (row.question_type === "MCQ_MULTIPLE" && correct.length < 2)
            issues.push(`languages[${index}] requires at least two correct options`);
          if (new Set(optionKeys).size !== optionKeys.length || optionKeys.some((key) => !key))
            issues.push(`languages[${index}] option keys must be unique and non-empty`);
          if (new Set(correct).size !== correct.length || correct.some((key) => !optionKeys.includes(key)))
            issues.push(`languages[${index}] correct answers must uniquely reference existing options`);
        }
        if (row.question_type === "TRUE_FALSE" && typeof answer?.value !== "boolean")
          issues.push(`languages[${index}] requires a boolean true/false answer`);
        if (row.question_type === "FILL_BLANK" && (!Array.isArray(answer?.acceptedValues) || !answer.acceptedValues.length))
          issues.push(`languages[${index}] requires at least one accepted fill-in-the-blank answer`);
        if (row.question_type === "NUMERICAL" && (typeof answer?.value !== "number" || !Number.isFinite(answer.value)))
          issues.push(`languages[${index}] requires a finite numerical answer`);
        if (row.question_type === "MATCHING" && (!Array.isArray(answer?.pairs) || !answer.pairs.length))
          issues.push(`languages[${index}] requires at least one matching pair`);
        if (row.question_type === "DESCRIPTIVE" && !language.solution && !answer?.rubric)
          issues.push(`languages[${index}] requires a solution or evaluation rubric`);
      }
    }
    if (Array.isArray(row.classifications)) {
      for (const [index, item] of row.classifications.entries()) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          issues.push(`classifications[${index}] must be an object`);
          continue;
        }
        const classification = item as Record<string, unknown>;
        for (const field of ["exam_id", "subject_id", "topic_id"])
          if (typeof classification[field] !== "string") issues.push(`classifications[${index}].${field} is required`);
      }
    }
    return issues;
  }
  private async parseFile(mediaId: string, format: CreateImportDto["import_format"]) {
    const { bytes } = await this.media.readImportFile(mediaId);
    if (format === "JSON") {
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      if (!Array.isArray(parsed) || !parsed.every((row) => row && typeof row === "object" && !Array.isArray(row)))
        throw new ConflictException({ code: "IMPORT_FILE_INVALID", message: "JSON import files must contain an array of row objects." });
      return parsed as Record<string, unknown>[];
    }
    if (format === "CSV") return this.parseCsv(new TextDecoder().decode(bytes));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(bytes) as never);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new ConflictException({ code: "IMPORT_FILE_INVALID", message: "The XLSX file has no worksheet." });
    const headers = (sheet.getRow(1).values as unknown[]).slice(1).map((value) => this.columnName(String(value ?? "")));
    return (
      sheet
        .getRows(2, Math.max(0, sheet.rowCount - 1))
        ?.filter((row) => (row.values as unknown[]).length > 1)
        .map((row) => Object.fromEntries(headers.map((header, index) => [header, row.getCell(index + 1).text]))) ?? []
    );
  }
  private parseCsv(source: string) {
    const lines = source
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter((line) => line.trim());
    if (!lines.length) return [];
    const parseLine = (line: string) =>
      line
        .match(/(?:,|^)(?:"([^"]*(?:""[^"]*)*)"|([^",]*))/g)
        ?.map((part) => part.replace(/^,/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) ?? [];
    const headers = parseLine(lines[0]).map((value) => this.columnName(value));
    return lines.slice(1).map((line) => Object.fromEntries(headers.map((header, index) => [header, parseLine(line)[index] ?? ""])));
  }
  private columnName(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }
}
