import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { AuditService } from "../../audit/audit.service";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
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

@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateQuestionDto, actor: InternalPrincipal, requestId: string) {
    this.validateQuestion(dto);
    await this.validateClassifications(dto.classifications);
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
        },
      });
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

  async list(query: ListQuestionsDto) {
    const where: Prisma.QuestionBankQuestionWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.query ? { questionCode: { contains: query.query.trim(), mode: "insensitive" } } : {}),
      ...(query.question_type || query.difficulty || query.exam_id || query.subject_id || query.topic_id || query.language_code
        ? {
            versions: {
              some: {
                ...(query.question_type ? { questionType: query.question_type } : {}),
                ...(query.difficulty ? { difficulty: query.difficulty } : {}),
                ...(query.language_code ? { languages: { some: { languageCode: query.language_code } } } : {}),
                ...(query.exam_id || query.subject_id || query.topic_id
                  ? {
                      classifications: {
                        some: {
                          ...(query.exam_id ? { examId: query.exam_id } : {}),
                          ...(query.subject_id ? { subjectId: query.subject_id } : {}),
                          ...(query.topic_id ? { topicId: query.topic_id } : {}),
                        },
                      },
                    }
                  : {}),
              },
            },
          }
        : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.questionBankQuestion.count({ where }),
      this.prisma.questionBankQuestion.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: questionDetailInclude,
      }),
    ]);
    return { data: items, pagination: { page: query.page, limit: query.limit, total, total_pages: Math.ceil(total / query.limit) } };
  }

  async get(id: string) {
    return { data: await this.mustFind(id) };
  }

  async update(id: string, dto: UpdateQuestionDto, actor: InternalPrincipal, requestId: string) {
    const current = await this.mustFind(id);
    if (current.status !== "DRAFT" || current.rowVersion !== dto.expected_row_version)
      throw new ConflictException({
        code: current.rowVersion !== dto.expected_row_version ? "QUESTION_VERSION_CONFLICT" : "QUESTION_VERSION_IMMUTABLE",
        message: "Only the current draft question can be updated with its current row version.",
      });
    this.validateQuestion(dto);
    await this.validateClassifications(dto.classifications);
    const version = current.versions[0];
    const data = await this.prisma.$transaction(async (tx) => {
      await tx.questionBankQuestion.update({ where: { id }, data: { updatedBy: actor.id, rowVersion: { increment: 1 } } });
      await tx.questionBankLanguage.deleteMany({ where: { questionVersionId: version.id } });
      await tx.questionBankClassification.deleteMany({ where: { questionVersionId: version.id } });
      const updated = await tx.questionBankVersion.update({
        where: { id: version.id },
        data: {
          questionType: dto.question_type,
          defaultLanguage: dto.primary_language,
          difficulty: dto.difficulty,
          cognitiveLevel: dto.cognitive_level ?? null,
          sourceType: dto.source_type,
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
    // Usage references are recorded by the later Usage submodule. Returning an
    // empty collection keeps this stable read endpoint available immediately.
    return { data: [] };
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
      if (["MCQ_SINGLE", "MCQ_MULTIPLE"].includes(dto.question_type) && (language.options?.length ?? 0) < 2)
        throw new UnprocessableEntityException({
          code: "QUESTION_INVALID_OPTIONS",
          message: "Multiple-choice questions require at least two options.",
        });
    }
  }
  private async validateClassifications(items: CreateQuestionDto["classifications"]) {
    if (items.filter((item) => item.is_primary).length > 1)
      throw new UnprocessableEntityException({ code: "QUESTION_INVALID_TAXONOMY", message: "Only one primary classification is allowed." });
    for (const item of items) {
      const [exam, cycle, subject, topic] = await Promise.all([
        this.prisma.exam.findFirst({ where: { id: item.exam_id, status: "ACTIVE", archivedAt: null } }),
        item.exam_cycle_id
          ? this.prisma.examCycle.findFirst({ where: { id: item.exam_cycle_id, examId: item.exam_id, archivedAt: null } })
          : Promise.resolve(true),
        this.prisma.syllabusSubject.findFirst({
          where: { id: item.subject_id, paper: { stage: { version: { syllabus: { cycle: { examId: item.exam_id } } } } } },
        }),
        this.prisma.syllabusTopic.findFirst({ where: { id: item.topic_id, syllabusSubjectId: item.subject_id, status: "ACTIVE" } }),
      ]);
      if (!exam || !cycle || !subject || !topic)
        throw new UnprocessableEntityException({
          code: "QUESTION_INVALID_TAXONOMY",
          message: "The examination, cycle, subject, or topic reference is invalid.",
        });
    }
  }
}
