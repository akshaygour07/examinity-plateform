import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { LanguagePayloadDto, UpdateLanguageDto } from "./dto/questions.dto";

@Injectable()
export class LanguagesService {
  constructor(private readonly prisma: PrismaService) {}
  async list(questionId: string) {
    const languages = await this.prisma.questionBankLanguage.findMany({
      where: { version: { questionId } },
      orderBy: { languageCode: "asc" },
    });
    return {
      data: languages.map((language) => {
        const safe = { ...language } as { answer?: unknown } & Omit<typeof language, "answer">;
        delete safe.answer;
        return safe;
      }),
    };
  }
  async add(questionId: string, payload: LanguagePayloadDto) {
    const version = await this.editableVersion(questionId);
    try {
      return {
        data: await this.prisma.questionBankLanguage.create({
          data: {
            questionVersionId: version.id,
            languageCode: payload.language_code,
            stem: payload.stem as Prisma.InputJsonValue,
            options: payload.options as Prisma.InputJsonValue | undefined,
            answer: payload.answer as Prisma.InputJsonValue | undefined,
            explanation: payload.explanation as Prisma.InputJsonValue | undefined,
            solution: payload.solution as Prisma.InputJsonValue | undefined,
          },
        }),
      };
    } catch (error: unknown) {
      if ((error as { code?: unknown }).code === "P2002")
        throw new ConflictException({ code: "QUESTION_INVALID_LANGUAGE", message: "This language variant already exists." });
      throw error;
    }
  }
  async update(questionId: string, languageId: string, payload: UpdateLanguageDto) {
    const version = await this.editableVersion(questionId);
    const item = await this.prisma.questionBankLanguage.findFirst({ where: { id: languageId, questionVersionId: version.id } });
    if (!item) throw new NotFoundException({ code: "QUESTION_LANGUAGE_NOT_FOUND", message: "The language variant was not found." });
    return {
      data: await this.prisma.questionBankLanguage.update({
        where: { id: languageId },
        data: {
          ...(payload.stem ? { stem: payload.stem as Prisma.InputJsonValue } : {}),
          ...(payload.options !== undefined ? { options: payload.options as Prisma.InputJsonValue } : {}),
          ...(payload.answer !== undefined ? { answer: payload.answer as Prisma.InputJsonValue } : {}),
          ...(payload.explanation !== undefined ? { explanation: payload.explanation as Prisma.InputJsonValue } : {}),
          ...(payload.solution !== undefined ? { solution: payload.solution as Prisma.InputJsonValue } : {}),
        },
      }),
    };
  }
  async remove(questionId: string, languageId: string) {
    const version = await this.editableVersion(questionId);
    const item = await this.prisma.questionBankLanguage.findFirst({ where: { id: languageId, questionVersionId: version.id } });
    if (!item) throw new NotFoundException({ code: "QUESTION_LANGUAGE_NOT_FOUND", message: "The language variant was not found." });
    if (item.languageCode === version.defaultLanguage)
      throw new ConflictException({ code: "QUESTION_INVALID_LANGUAGE", message: "The default language cannot be deleted." });
    await this.prisma.questionBankLanguage.delete({ where: { id: languageId } });
    return { data: { id: languageId, deleted: true } };
  }
  async validate(questionId: string, languageId: string) {
    const item = await this.prisma.questionBankLanguage.findFirst({ where: { id: languageId, version: { questionId } } });
    if (!item) throw new NotFoundException({ code: "QUESTION_LANGUAGE_NOT_FOUND", message: "The language variant was not found." });
    return { data: { valid: Boolean(item.stem), language_id: item.id } };
  }
  private async editableVersion(questionId: string) {
    const version = await this.prisma.questionBankVersion.findFirst({
      where: { questionId, status: "DRAFT", question: { deletedAt: null } },
      orderBy: { versionNumber: "desc" },
    });
    if (!version) throw new ConflictException({ code: "QUESTION_VERSION_IMMUTABLE", message: "An editable draft version is required." });
    return version;
  }
}
