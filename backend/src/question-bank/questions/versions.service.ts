import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
import { CreateVersionDto } from "./dto/questions.dto";

const include = { languages: true, classifications: true };

@Injectable()
export class VersionsService {
  constructor(private readonly prisma: PrismaService) {}
  async list(questionId: string) {
    await this.question(questionId);
    return { data: await this.prisma.questionBankVersion.findMany({ where: { questionId }, include, orderBy: { versionNumber: "desc" } }) };
  }
  async get(questionId: string, versionId: string) {
    return { data: await this.version(questionId, versionId) };
  }
  async create(questionId: string, dto: CreateVersionDto, actor: InternalPrincipal) {
    await this.question(questionId);
    const source = dto.source_version_id
      ? await this.version(questionId, dto.source_version_id)
      : await this.prisma.questionBankVersion.findFirst({ where: { questionId }, orderBy: { versionNumber: "desc" }, include });
    if (!source) throw new NotFoundException({ code: "QUESTION_VERSION_NOT_FOUND", message: "No source version was found." });
    const version = await this.prisma.$transaction(async (tx) => {
      const count = await tx.questionBankVersion.count({ where: { questionId } });
      return tx.questionBankVersion.create({
        data: {
          questionId,
          versionNumber: count + 1,
          questionType: source.questionType,
          defaultLanguage: source.defaultLanguage,
          difficulty: source.difficulty,
          cognitiveLevel: source.cognitiveLevel,
          sourceType: source.sourceType,
          sourceReference: source.sourceReference,
          questionYear: source.questionYear,
          defaultMarks: source.defaultMarks,
          defaultNegativeMarks: source.defaultNegativeMarks,
          createdBy: actor.id,
          updatedBy: actor.id,
          languages: {
            create: source.languages.map((item) => ({
              languageCode: item.languageCode,
              stem: item.stem as Prisma.InputJsonValue,
              options: (item.options ?? undefined) as Prisma.InputJsonValue | undefined,
              answer: (item.answer ?? undefined) as Prisma.InputJsonValue | undefined,
              explanation: (item.explanation ?? undefined) as Prisma.InputJsonValue | undefined,
              solution: (item.solution ?? undefined) as Prisma.InputJsonValue | undefined,
            })),
          },
          classifications: {
            create: source.classifications.map((item) => ({
              examId: item.examId,
              examCycleId: item.examCycleId,
              subjectId: item.subjectId,
              topicId: item.topicId,
              chapterId: item.chapterId,
              isPrimary: item.isPrimary,
            })),
          },
        },
        include,
      });
    });
    return { data: version };
  }
  async diff(questionId: string, versionId: string, againstVersionId?: string) {
    const current = await this.version(questionId, versionId);
    const previous = againstVersionId
      ? await this.version(questionId, againstVersionId)
      : await this.prisma.questionBankVersion.findFirst({ where: { questionId, versionNumber: current.versionNumber - 1 }, include });
    return {
      data: {
        version: current,
        compared_with: previous ?? null,
        changed: previous ? JSON.stringify(current) !== JSON.stringify(previous) : true,
      },
    };
  }
  async validate(questionId: string, versionId: string) {
    const version = await this.version(questionId, versionId);
    const errors: string[] = [];
    if (!version.languages.some((item) => item.languageCode === version.defaultLanguage)) errors.push("Default language is missing.");
    if (!version.classifications.length) errors.push("At least one classification is required.");
    if (
      ["MCQ_SINGLE", "MCQ_MULTIPLE"].includes(version.questionType) &&
      version.languages.some((item) => !Array.isArray(item.options) || item.options.length < 2)
    )
      errors.push("Multiple-choice questions require at least two options.");
    return { data: { valid: errors.length === 0, errors } };
  }
  private async question(id: string) {
    const item = await this.prisma.questionBankQuestion.findFirst({ where: { id, deletedAt: null } });
    if (!item) throw new NotFoundException({ code: "QUESTION_NOT_FOUND", message: "The question was not found." });
    return item;
  }
  private async version(questionId: string, id: string) {
    const item = await this.prisma.questionBankVersion.findFirst({ where: { id, questionId }, include });
    if (!item) throw new NotFoundException({ code: "QUESTION_VERSION_NOT_FOUND", message: "The question version was not found." });
    return item;
  }
}
