import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { CreateTranslationDto, UpdateTranslationDto } from "./translation.dto";

@Injectable()
export class TranslationsService {
  constructor(private readonly prisma: PrismaService) {}
  async list(contentItemId: string) {
    return { data: await this.prisma.cmsContentTranslation.findMany({ where: { contentItemId }, orderBy: { locale: "asc" } }) };
  }
  async create(contentItemId: string, dto: CreateTranslationDto) {
    const item = await this.prisma.cmsContentItem.findUnique({
      where: { id: contentItemId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });
    if (!item) throw new NotFoundException({ code: "content_not_found", message: "Content item was not found." });
    if (!dto.sourceRevisionId)
      throw new UnprocessableEntityException({
        code: "source_revision_required",
        message: "sourceRevisionId is required to create a translation.",
      });
    const existing = await this.prisma.cmsContentTranslation.findUnique({
      where: { contentItemId_locale: { contentItemId, locale: dto.locale } },
    });
    if (existing) throw new ConflictException({ code: "translation_exists", message: "A translation for this locale already exists." });
    const source = item.revisions.find((revision) => revision.id === dto.sourceRevisionId);
    if (!source)
      throw new UnprocessableEntityException({
        code: "source_revision_not_owned_by_content",
        message: "sourceRevisionId does not belong to this content item.",
      });
    if (source.locale === dto.locale)
      throw new UnprocessableEntityException({
        code: "translation_locale_matches_source",
        message: "Translation locale must differ from the source locale.",
      });
    return this.prisma.$transaction(async (tx) => {
      const revision = await tx.cmsContentRevision.create({
        data: {
          contentItemId,
          revisionNumber: Math.max(0, ...item.revisions.map((entry) => entry.revisionNumber)) + 1,
          locale: dto.locale,
          title: source.title,
          summary: source.summary,
          slug: `${source.slug}-${dto.locale}`,
          body: source.body as Prisma.InputJsonValue,
          plainText: source.plainText,
          status: "DRAFT",
          createdByUserId: source.createdByUserId,
        },
      });
      const translation = await tx.cmsContentTranslation.create({
        data: {
          contentItemId,
          locale: dto.locale,
          sourceRevisionId: source.id,
          currentRevisionId: revision.id,
          translationStatus: "IN_PROGRESS",
        },
      });
      return { data: translation };
    });
  }
  async update(id: string, dto: UpdateTranslationDto) {
    const translation = await this.prisma.cmsContentTranslation.findUnique({ where: { id } });
    if (!translation) throw new NotFoundException({ code: "translation_not_found", message: "Translation was not found." });
    const ids = [dto.sourceRevisionId, dto.currentRevisionId].filter((value): value is string => Boolean(value));
    if (
      ids.length &&
      (await this.prisma.cmsContentRevision.count({ where: { id: { in: ids }, contentItemId: translation.contentItemId } })) !== ids.length
    )
      throw new UnprocessableEntityException({
        code: "translation_revision_not_owned_by_content",
        message: "Translation revisions must belong to the same content item.",
      });
    return { data: await this.prisma.cmsContentTranslation.update({ where: { id }, data: dto }) };
  }
  async markOutdated(id: string) {
    return this.update(id, { translationStatus: "OUTDATED" });
  }
}
