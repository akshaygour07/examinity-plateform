import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { RegisterQuestionUsageDto } from "./consumers.dto";

const include = { languages: true, classifications: true, mediaReferences: true };

/** Resolves published question versions and tracks downstream product usage. */
@Injectable()
export class QuestionConsumersService {
  constructor(private readonly prisma: PrismaService) {}
  async current(questionId: string) {
    const question = await this.prisma.questionBankQuestion.findFirst({
      where: { id: questionId, status: "PUBLISHED", deletedAt: null, currentPublishedVersionId: { not: null } },
      include: { versions: { where: { status: "PUBLISHED" }, include } },
    });
    const version = question?.versions.find((item) => item.id === question.currentPublishedVersionId);
    if (!version) throw new NotFoundException({ code: "PUBLISHED_QUESTION_NOT_FOUND", message: "No published question is available." });
    return { data: version };
  }
  async version(questionId: string, versionId: string) {
    const version = await this.prisma.questionBankVersion.findFirst({
      where: { id: versionId, questionId, publications: { some: { publicationStatus: { in: ["PUBLISHED", "RETIRED"] } } } },
      include,
    });
    if (!version)
      throw new NotFoundException({
        code: "PUBLISHED_QUESTION_VERSION_NOT_FOUND",
        message: "The published historical version was not found.",
      });
    return { data: version };
  }
  async bulkResolve(references: { question_id: string; version_id: string }[]) {
    return {
      data: await Promise.all(
        references.map((reference) => this.version(reference.question_id, reference.version_id).then((result) => result.data)),
      ),
    };
  }
  async registerUsage(dto: RegisterQuestionUsageDto) {
    await this.version(dto.question_id, dto.version_id);
    const usage = await this.prisma.questionBankUsage.upsert({
      where: {
        questionVersionId_consumerModule_consumerObjectId_consumerObjectType: {
          questionVersionId: dto.version_id,
          consumerModule: dto.consumer_module,
          consumerObjectId: dto.consumer_object_id,
          consumerObjectType: dto.consumer_object_type,
        },
      },
      create: {
        questionId: dto.question_id,
        questionVersionId: dto.version_id,
        consumerModule: dto.consumer_module,
        consumerObjectId: dto.consumer_object_id,
        consumerObjectType: dto.consumer_object_type,
      },
      update: { usageStatus: "ACTIVE", lastReferencedAt: new Date() },
    });
    return { data: usage };
  }
  async usage(questionId: string) {
    const question = await this.prisma.questionBankQuestion.findFirst({ where: { id: questionId, deletedAt: null } });
    if (!question) throw new NotFoundException({ code: "QUESTION_NOT_FOUND", message: "The question was not found." });
    return { data: await this.prisma.questionBankUsage.findMany({ where: { questionId }, orderBy: { lastReferencedAt: "desc" } }) };
  }
}
