import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { AuditService } from "../../audit/audit.service";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
import { M2TaxonomyAdapter } from "../integrations/m2-taxonomy.adapter";
import { M1MediaAdapter } from "../integrations/m1-media.adapter";
import { CreateQuestionDto, ListQuestionsDto, UpdateQuestionDto } from "./dto/questions.dto";

const questionDetailInclude = {
  versions: {
    orderBy: { versionNumber: "desc" as const },
    include: {
      languages: { orderBy: { languageCode: "asc" as const } },
      classifications: { orderBy: { createdAt: "asc" as const } },
    },
  },
};

/** Owns question authoring, validation, search, and version-backed persistence. */
@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly taxonomy: M2TaxonomyAdapter,
    private readonly media: M1MediaAdapter,
  ) {}

  /** Validates and persists a new draft question and its first immutable version. */
  async create(dto: CreateQuestionDto, actor: InternalPrincipal, requestId: string) {
    this.validateQuestion(dto);
    this.validatePrimaryClassification(dto.classifications);
    await this.taxonomy.validateClassifications(dto.classifications);
    await this.validateReferences(dto);
    await this.validatePassageParent(dto);
    const result = await this.prisma.$transaction(async (tx) => {
      const [sequence] = await tx.$queryRaw<{ value: bigint }[]>`SELECT nextval('question_bank.question_code_seq') AS value`;
      const question = await tx.questionBankQuestion.create({
        data: { questionCode: `QBM-${sequence!.value.toString().padStart(6, "0")}`, createdBy: actor.id, updatedBy: actor.id },
      });
      const version = await tx.questionBankVersion.create({
        data: {
          questionId: question.id,
          versionNumber: 1,
          questionType: dto.question_type,
          defaultLanguage: dto.primary_language,
          difficulty: dto.difficulty,
          cognitiveLevel: dto.cognitive_level ?? null,
          sourceType: dto.source_type,
          passageParentVersionId: dto.passage_parent_version_id ?? null,
          sourceReference: dto.source_reference ?? null,
          questionYear: dto.question_year ?? null,
          defaultMarks: dto.default_marks ?? 1,
          defaultNegativeMarks: dto.default_negative_marks ?? 0,
          createdBy: actor.id,
          updatedBy: actor.id,
          languages: { create: dto.languages.map((item) => this.languageData(item)) },
          classifications: {
            create: dto.classifications.map((item, index) => ({
              examId: item.exam_id,
              examCycleId: item.exam_cycle_id ?? null,
              subjectId: item.subject_id,
              topicId: item.topic_id,
              chapterId: item.chapter_id ?? null,
              isPrimary: item.is_primary ?? index === 0,
            })),
          },
          tagMappings: dto.tag_ids?.length ? { create: dto.tag_ids.map((tagId) => ({ tagId })) } : undefined,
          mediaReferences: dto.media_references?.length
            ? {
                create: dto.media_references.map((item) => ({
                  mediaAssetId: item.media_asset_id,
                  placement: item.placement ?? "QUESTION",
                  alternativeText: item.alternative_text ?? null,
                  displayOrder: item.display_order ?? 0,
                })),
              }
            : undefined,
        },
      });
      await tx.questionBankQuestion.update({ where: { id: question.id }, data: { currentWorkingVersionId: version.id } });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: "QUESTION_CREATED",
          resourceType: "question",
          resourceId: question.id,
          requestId,
          result: "SUCCESS",
          metadata: { version_id: version.id, question_code: question.questionCode },
        },
        tx,
      );
      return { question, version };
    });
    return {
      data: {
        id: result.question.id,
        question_code: result.question.questionCode,
        status: result.question.status,
        version: result.version.versionNumber,
        created_at: result.question.createdAt,
      },
    };
  }

  /** Returns filtered question records with answer keys removed from authoring content. */
  async list(query: ListQuestionsDto) {
    const versionFilters: Prisma.QuestionBankVersionWhereInput = {
      ...(query.question_type ? { questionType: query.question_type } : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.cognitive_level ? { cognitiveLevel: query.cognitive_level } : {}),
      ...(query.source_type ? { sourceType: query.source_type } : {}),
      ...(query.question_year ? { questionYear: query.question_year } : {}),
      ...(query.reviewer_id ? { assignedReviewerId: query.reviewer_id } : {}),
      ...(query.language_code ? { languages: { some: { languageCode: query.language_code } } } : {}),
      ...(query.tag_ids?.length ? { tagMappings: { some: { tagId: { in: query.tag_ids } } } } : {}),
      ...(query.exam_id || query.exam_cycle_id || query.subject_id || query.topic_id || query.chapter_id
        ? {
            classifications: {
              some: {
                ...(query.exam_id ? { examId: query.exam_id } : {}),
                ...(query.exam_cycle_id ? { examCycleId: query.exam_cycle_id } : {}),
                ...(query.subject_id ? { subjectId: query.subject_id } : {}),
                ...(query.topic_id ? { topicId: query.topic_id } : {}),
                ...(query.chapter_id ? { chapterId: query.chapter_id } : {}),
              },
            },
          }
        : {}),
    };
    const where: Prisma.QuestionBankQuestionWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.created_by ? { createdBy: query.created_by } : {}),
      ...(query.created_from || query.created_to
        ? {
            createdAt: {
              ...(query.created_from ? { gte: new Date(query.created_from) } : {}),
              ...(query.created_to ? { lte: new Date(query.created_to) } : {}),
            },
          }
        : {}),
      ...(query.updated_from || query.updated_to
        ? {
            updatedAt: {
              ...(query.updated_from ? { gte: new Date(query.updated_from) } : {}),
              ...(query.updated_to ? { lte: new Date(query.updated_to) } : {}),
            },
          }
        : {}),
      ...(Object.keys(versionFilters).length ? { versions: { some: versionFilters } } : {}),
      ...(query.query
        ? {
            OR: [
              { questionCode: { contains: query.query.trim(), mode: "insensitive" } },
              { versions: { some: { languages: { some: { stem: { path: ["text"], string_contains: query.query.trim() } } } } } },
            ],
          }
        : {}),
    };
    const orderBy =
      query.sort_by === "question_code"
        ? { questionCode: query.sort_order }
        : query.sort_by === "created_at"
          ? { createdAt: query.sort_order }
          : { updatedAt: query.sort_order };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.questionBankQuestion.count({ where }),
      this.prisma.questionBankQuestion.findMany({
        where,
        orderBy: [orderBy, { id: "desc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: questionDetailInclude,
      }),
    ]);
    return {
      data: items.map((item) => this.redactAnswers(item)),
      pagination: { page: query.page, limit: query.limit, total, total_pages: Math.ceil(total / query.limit) },
    };
  }

  /** Returns a question detail view with answer keys redacted. */
  async get(id: string) {
    return { data: this.redactAnswers(await this.mustFind(id)) };
  }

  /** Replaces the current draft content using optimistic row-version concurrency. */
  async update(id: string, dto: UpdateQuestionDto, actor: InternalPrincipal, requestId: string) {
    const current = await this.mustFind(id);
    const version = current.versions.find((item) => item.status === "DRAFT");
    if (!version || current.rowVersion !== dto.expected_row_version)
      throw new ConflictException({
        code: current.rowVersion !== dto.expected_row_version ? "QUESTION_VERSION_CONFLICT" : "QUESTION_VERSION_IMMUTABLE",
        message: "Only the current draft question can be updated with its current row version.",
      });
    this.validateQuestion(dto);
    this.validatePrimaryClassification(dto.classifications);
    await this.taxonomy.validateClassifications(dto.classifications);
    await this.validateReferences(dto);
    await this.validatePassageParent(dto);
    const data = await this.prisma.$transaction(async (tx) => {
      await tx.questionBankQuestion.update({ where: { id }, data: { updatedBy: actor.id, rowVersion: { increment: 1 } } });
      await tx.questionBankLanguage.deleteMany({ where: { questionVersionId: version.id } });
      await tx.questionBankClassification.deleteMany({ where: { questionVersionId: version.id } });
      await tx.questionBankTagMapping.deleteMany({ where: { questionVersionId: version.id } });
      await tx.questionBankMediaReference.deleteMany({ where: { questionVersionId: version.id } });
      const updated = await tx.questionBankVersion.update({
        where: { id: version.id },
        data: {
          questionType: dto.question_type,
          defaultLanguage: dto.primary_language,
          difficulty: dto.difficulty,
          cognitiveLevel: dto.cognitive_level ?? null,
          sourceType: dto.source_type,
          passageParentVersionId: dto.passage_parent_version_id ?? null,
          sourceReference: dto.source_reference ?? null,
          questionYear: dto.question_year ?? null,
          defaultMarks: dto.default_marks ?? 1,
          defaultNegativeMarks: dto.default_negative_marks ?? 0,
          updatedBy: actor.id,
          rowVersion: { increment: 1 },
          languages: { create: dto.languages.map((item) => this.languageData(item)) },
          classifications: {
            create: dto.classifications.map((item, index) => ({
              examId: item.exam_id,
              examCycleId: item.exam_cycle_id ?? null,
              subjectId: item.subject_id,
              topicId: item.topic_id,
              chapterId: item.chapter_id ?? null,
              isPrimary: item.is_primary ?? index === 0,
            })),
          },
          tagMappings: dto.tag_ids?.length ? { create: dto.tag_ids.map((tagId) => ({ tagId })) } : undefined,
          mediaReferences: dto.media_references?.length
            ? {
                create: dto.media_references.map((item) => ({
                  mediaAssetId: item.media_asset_id,
                  placement: item.placement ?? "QUESTION",
                  alternativeText: item.alternative_text ?? null,
                  displayOrder: item.display_order ?? 0,
                })),
              }
            : undefined,
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: "QUESTION_UPDATED",
          resourceType: "question",
          resourceId: id,
          requestId,
          result: "SUCCESS",
          metadata: { version_id: version.id },
        },
        tx,
      );
      return updated;
    });
    return { data: { id, version_id: data.id, row_version: current.rowVersion + 1, updated_at: data.updatedAt } };
  }

  async remove(id: string, actor: InternalPrincipal, requestId: string) {
    const current = await this.mustFind(id);
    if (current.status !== "DRAFT")
      throw new ConflictException({ code: "QUESTION_IN_USE", message: "Only draft questions can be deleted." });
    if (await this.prisma.questionBankUsage.count({ where: { questionId: id, usageStatus: "ACTIVE" } }))
      throw new ConflictException({ code: "QUESTION_IN_USE", message: "A referenced question cannot be deleted." });
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankQuestion.update({
        where: { id },
        data: { deletedAt: new Date(), updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        { actorUserId: actor.id, action: "QUESTION_DELETED", resourceType: "question", resourceId: id, requestId, result: "SUCCESS" },
        tx,
      );
    });
    return { data: { id, deleted: true } };
  }

  async preview(id: string) {
    const question = await this.mustFind(id);
    return {
      data: {
        ...question,
        versions: question.versions.map((version) => ({
          ...version,
          languages: version.languages.map((item) => {
            const language = { ...item } as { answer?: unknown } & Omit<typeof item, "answer">;
            delete language.answer;
            return language;
          }),
        })),
      },
    };
  }

  async duplicate(id: string, actor: InternalPrincipal, requestId: string) {
    const source = await this.mustFind(id);
    const version = source.versions[0];
    if (!version) throw new NotFoundException({ code: "QUESTION_VERSION_NOT_FOUND", message: "The source question has no version." });
    return this.create(
      {
        question_type: version.questionType,
        primary_language: version.defaultLanguage,
        difficulty: version.difficulty,
        cognitive_level: version.cognitiveLevel ?? undefined,
        source_type: version.sourceType,
        source_reference: version.sourceReference ?? undefined,
        question_year: version.questionYear ?? undefined,
        default_marks: Number(version.defaultMarks),
        default_negative_marks: Number(version.defaultNegativeMarks),
        languages: version.languages.map((item) => ({
          language_code: item.languageCode,
          stem: item.stem as Record<string, unknown>,
          options: (item.options ?? undefined) as Record<string, unknown>[] | undefined,
          answer: (item.answer ?? undefined) as Record<string, unknown> | undefined,
          explanation: (item.explanation ?? undefined) as Record<string, unknown> | undefined,
          solution: (item.solution ?? undefined) as Record<string, unknown> | undefined,
        })),
        classifications: version.classifications.map((item) => ({
          exam_id: item.examId,
          exam_cycle_id: item.examCycleId ?? undefined,
          subject_id: item.subjectId,
          topic_id: item.topicId,
          chapter_id: item.chapterId ?? undefined,
          is_primary: item.isPrimary,
        })),
      },
      actor,
      requestId,
    );
  }

  async usage(id: string) {
    await this.mustFind(id);
    return { data: await this.prisma.questionBankUsage.findMany({ where: { questionId: id }, orderBy: { lastReferencedAt: "desc" } }) };
  }

  async passageChildren(id: string) {
    const question = await this.mustFind(id);
    const passage = question.versions.find((version) => version.questionType === "PASSAGE_BASED");
    if (!passage) throw new NotFoundException({ code: "PASSAGE_NOT_FOUND", message: "The question is not a passage." });
    return {
      data: await this.prisma.questionBankVersion.findMany({
        where: { passageParentVersionId: passage.id },
        include: { question: true, languages: true },
        orderBy: { createdAt: "asc" },
      }),
    };
  }

  private async mustFind(id: string) {
    const question = await this.prisma.questionBankQuestion.findFirst({
      where: { id, deletedAt: null },
      include: questionDetailInclude,
    });
    if (!question) throw new NotFoundException({ code: "QUESTION_NOT_FOUND", message: "The question was not found." });
    return question;
  }
  private languageData(item: CreateQuestionDto["languages"][number]) {
    return {
      languageCode: item.language_code,
      stem: item.stem as Prisma.InputJsonValue,
      options: item.options as Prisma.InputJsonValue | undefined,
      answer: item.answer as Prisma.InputJsonValue | undefined,
      explanation: item.explanation as Prisma.InputJsonValue | undefined,
      solution: item.solution as Prisma.InputJsonValue | undefined,
    };
  }
  /** Enforces language and question-type answer invariants before persistence. */
  private validateQuestion(dto: CreateQuestionDto) {
    if (!dto.languages.some((language) => language.language_code === dto.primary_language))
      throw new UnprocessableEntityException({
        code: "QUESTION_INVALID_LANGUAGE",
        message: "The primary language must be included in languages.",
      });
    if (new Set(dto.languages.map((language) => language.language_code)).size !== dto.languages.length)
      throw new UnprocessableEntityException({
        code: "QUESTION_INVALID_LANGUAGE",
        message: "Duplicate language variants are not allowed.",
      });
    for (const language of dto.languages) {
      if (!Object.keys(language.stem).length)
        throw new UnprocessableEntityException({ code: "INVALID_QUESTION_CONTENT", message: "Question content cannot be blank." });
      if (["MCQ_SINGLE", "MCQ_MULTIPLE"].includes(dto.question_type) && (language.options?.length ?? 0) < 2)
        throw new UnprocessableEntityException({
          code: "QUESTION_INVALID_OPTIONS",
          message: "Multiple-choice questions require at least two options.",
        });
      this.validateAnswer(dto.question_type, language);
    }
  }
  private validateAnswer(type: string, language: CreateQuestionDto["languages"][number]) {
    const answer = language.answer as
      { correctOptionKeys?: unknown; value?: unknown; acceptedValues?: unknown; pairs?: unknown; rubric?: unknown } | undefined;
    const options = language.options ?? [];
    const keys = options.map((option) =>
      String((option as { key?: unknown; optionKey?: unknown }).key ?? (option as { optionKey?: unknown }).optionKey ?? ""),
    );
    if (new Set(keys).size !== keys.length || keys.some((key) => !key))
      throw new UnprocessableEntityException({ code: "INVALID_QUESTION_ANSWER", message: "Option keys must be unique." });
    const correct = Array.isArray(answer?.correctOptionKeys) ? answer.correctOptionKeys.map(String) : [];
    if (["MCQ_SINGLE", "MCQ_MULTIPLE", "ASSERTION_REASON"].includes(type)) {
      if ((type === "MCQ_SINGLE" || type === "ASSERTION_REASON") && correct.length !== 1)
        throw new UnprocessableEntityException({ code: "INVALID_QUESTION_ANSWER", message: "Exactly one correct option is required." });
      if (type === "MCQ_MULTIPLE" && correct.length < 2)
        throw new UnprocessableEntityException({ code: "INVALID_QUESTION_ANSWER", message: "At least two correct options are required." });
      if (new Set(correct).size !== correct.length)
        throw new UnprocessableEntityException({ code: "INVALID_QUESTION_ANSWER", message: "Correct option keys must be unique." });
      if (correct.some((key) => !keys.includes(key)))
        throw new UnprocessableEntityException({
          code: "INVALID_QUESTION_ANSWER",
          message: "Correct answers must reference existing options.",
        });
    }
    if (type === "TRUE_FALSE" && typeof answer?.value !== "boolean")
      throw new UnprocessableEntityException({
        code: "INVALID_QUESTION_ANSWER",
        message: "True/false questions require a boolean answer.",
      });
    if (type === "FILL_BLANK" && (!Array.isArray(answer?.acceptedValues) || !answer.acceptedValues.length))
      throw new UnprocessableEntityException({
        code: "INVALID_QUESTION_ANSWER",
        message: "Fill-in-the-blank questions require accepted answers.",
      });
    if (type === "NUMERICAL" && (typeof answer?.value !== "number" || !Number.isFinite(answer.value)))
      throw new UnprocessableEntityException({
        code: "INVALID_QUESTION_ANSWER",
        message: "Numerical questions require a finite numeric answer.",
      });
    if (type === "MATCHING" && (!Array.isArray(answer?.pairs) || !answer.pairs.length))
      throw new UnprocessableEntityException({ code: "INVALID_QUESTION_ANSWER", message: "Matching questions require mapping pairs." });
    if (type === "DESCRIPTIVE" && !language.solution && !answer?.rubric)
      throw new UnprocessableEntityException({
        code: "INVALID_QUESTION_ANSWER",
        message: "Descriptive questions require a solution or rubric.",
      });
  }
  private async validateReferences(dto: CreateQuestionDto) {
    const tagIds = [...new Set(dto.tag_ids ?? [])];
    if (tagIds.length) {
      const count = await this.prisma.questionBankTag.count({ where: { id: { in: tagIds }, active: true } });
      if (count !== tagIds.length)
        throw new UnprocessableEntityException({ code: "QUESTION_INVALID_TAG", message: "Every tag must exist and be active." });
    }
    await Promise.all((dto.media_references ?? []).map((item) => this.media.requireAvailable(item.media_asset_id)));
  }
  private async validatePassageParent(dto: CreateQuestionDto) {
    if (!dto.passage_parent_version_id) {
      if (dto.question_type === "PASSAGE_BASED") return;
      return;
    }
    const parent = await this.prisma.questionBankVersion.findFirst({
      where: { id: dto.passage_parent_version_id, questionType: "PASSAGE_BASED" },
    });
    if (!parent)
      throw new UnprocessableEntityException({ code: "INVALID_PASSAGE_PARENT", message: "The passage parent version was not found." });
  }
  private redactAnswers<T extends { versions: { languages: unknown[] }[] }>(question: T) {
    return {
      ...question,
      versions: question.versions.map((version) => ({
        ...version,
        languages: version.languages.map((language) => {
          const safe = { ...(language as Record<string, unknown>) };
          delete safe.answer;
          return safe;
        }),
      })),
    };
  }
  private validatePrimaryClassification(items: CreateQuestionDto["classifications"]) {
    if (items.filter((item) => item.is_primary).length > 1)
      throw new UnprocessableEntityException({ code: "QUESTION_INVALID_TAXONOMY", message: "Only one primary classification is allowed." });
  }
}
