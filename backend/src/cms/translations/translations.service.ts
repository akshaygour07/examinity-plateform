import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { CreateTranslationDto, UpdateTranslationDto } from "./translation.dto";

@Injectable()
export class TranslationsService {
  constructor(private readonly prisma: PrismaService) {}
  async list(contentItemId: string) {
    return { data: await this.prisma.cmsContentTranslation.findMany({ where: { contentItemId }, orderBy: { locale: "asc" } }) };
  }
  async create(contentItemId: string, dto: CreateTranslationDto) {
    const item = await this.prisma.cmsContentItem.findUnique({ where: { id: contentItemId } });
    if (!item) throw new NotFoundException({ code: "content_not_found", message: "Content item was not found." });
    const existing = await this.prisma.cmsContentTranslation.findUnique({
      where: { contentItemId_locale: { contentItemId, locale: dto.locale } },
    });
    if (existing) throw new ConflictException({ code: "translation_exists", message: "A translation for this locale already exists." });
    return {
      data: await this.prisma.cmsContentTranslation.create({
        data: { contentItemId, locale: dto.locale, sourceRevisionId: dto.sourceRevisionId, currentRevisionId: dto.currentRevisionId },
      }),
    };
  }
  async update(id: string, dto: UpdateTranslationDto) {
    const translation = await this.prisma.cmsContentTranslation.findUnique({ where: { id } });
    if (!translation) throw new NotFoundException({ code: "translation_not_found", message: "Translation was not found." });
    return { data: await this.prisma.cmsContentTranslation.update({ where: { id }, data: dto }) };
  }
  async markOutdated(id: string) {
    return this.update(id, { translationStatus: "OUTDATED" });
  }
}
