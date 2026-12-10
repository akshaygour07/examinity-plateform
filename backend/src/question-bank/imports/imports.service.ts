import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { AuditService } from "../../audit/audit.service";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
import { CreateImportDto } from "./dto/imports.dto";
import { M1MediaAdapter } from "../integrations/m1-media.adapter";
import ExcelJS from "exceljs";

@Injectable()
export class QuestionImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: M1MediaAdapter,
  ) {}
  templates() {
    return {
      data: {
        formats: ["CSV", "XLSX", "JSON"],
        fields: ["question_type", "primary_language", "difficulty", "source_type", "languages", "classifications"],
      },
    };
  }
  async create(dto: CreateImportDto, actor: InternalPrincipal, requestId: string) {
    await this.media.requireAvailable(dto.file_media_id);
    const rows = dto.rows?.map((row) => row.raw_data) ?? (await this.parseFile(dto.file_media_id, dto.import_format));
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
            sourceType: String(data.source_type),
            createdBy: actor.id,
            updatedBy: actor.id,
          },
        });
        const tags = Array.isArray(data.tag_ids)
          ? data.tag_ids.map(String)
          : typeof data.tags === "string"
            ? data.tags
                .split(",")
                .map((tag) => tag.trim().toLocaleLowerCase("en-US"))
                .filter(Boolean)
            : [];
        if (tags.length) {
          const tagRecords = await tx.questionBankTag.findMany({
            where: { active: true, OR: [{ id: { in: tags } }, { normalizedName: { in: tags } }] },
          });
          if (tagRecords.length !== new Set(tags).size) {
            await tx.questionBankImportStagingRecord.update({
              where: { id: row.id },
              data: { validationStatus: "INVALID", errorsJson: ["One or more tags are unknown or inactive"] },
            });
            continue;
          }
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
    await this.job(id);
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
    const row = data as Record<string, unknown>;
    const issues: string[] = [];
    for (const field of ["question_type", "primary_language", "difficulty", "source_type"])
      if (!row[field]) issues.push(`${field} is required`);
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
