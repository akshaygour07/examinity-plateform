import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { ReplaceCategoriesDto, ReplaceTagsDto } from "./classification.dto";

@Injectable()
export class ClassificationService {
  constructor(private readonly prisma: PrismaService) {}
  async categories(contentItemId: string) {
    await this.assertContent(contentItemId);
    return {
      data: await this.prisma.cmsContentCategory.findMany({
        where: { contentItemId },
        include: { category: true },
        orderBy: { isPrimary: "desc" },
      }),
    };
  }
  async tags(contentItemId: string) {
    await this.assertContent(contentItemId);
    return {
      data: await this.prisma.cmsContentTag.findMany({
        where: { contentItemId },
        include: { tag: true },
        orderBy: { tag: { name: "asc" } },
      }),
    };
  }
  async replaceCategories(contentItemId: string, dto: ReplaceCategoriesDto) {
    await this.assertContent(contentItemId);
    if (dto.items.filter((item) => item.isPrimary).length > 1)
      throw new UnprocessableEntityException({ code: "multiple_primary_categories", message: "Only one primary category is allowed." });
    const ids = [...new Set(dto.items.map((item) => item.categoryId))];
    if (ids.length !== dto.items.length)
      throw new ConflictException({ code: "duplicate_categories", message: "Duplicate categories are not allowed." });
    if ((await this.prisma.cmsCategory.count({ where: { id: { in: ids }, isActive: true } })) !== ids.length)
      throw new NotFoundException({ code: "category_not_found", message: "One or more categories are inactive or missing." });
    await this.prisma.$transaction(async (tx) => {
      await tx.cmsContentCategory.deleteMany({ where: { contentItemId } });
      if (dto.items.length) await tx.cmsContentCategory.createMany({ data: dto.items.map((item) => ({ ...item, contentItemId })) });
    });
    return this.categories(contentItemId);
  }
  async replaceTags(contentItemId: string, dto: ReplaceTagsDto) {
    await this.assertContent(contentItemId);
    const ids = [...new Set(dto.tagIds)];
    if (ids.length !== dto.tagIds.length)
      throw new ConflictException({ code: "duplicate_tags", message: "Duplicate tags are not allowed." });
    if ((await this.prisma.cmsTag.count({ where: { id: { in: ids }, isActive: true } })) !== ids.length)
      throw new NotFoundException({ code: "tag_not_found", message: "One or more tags are inactive or missing." });
    await this.prisma.$transaction(async (tx) => {
      await tx.cmsContentTag.deleteMany({ where: { contentItemId } });
      if (ids.length) await tx.cmsContentTag.createMany({ data: ids.map((tagId) => ({ contentItemId, tagId })) });
    });
    return this.tags(contentItemId);
  }
  private async assertContent(id: string) {
    if (!(await this.prisma.cmsContentItem.findFirst({ where: { id, deletedAt: null }, select: { id: true } })))
      throw new NotFoundException({ code: "content_not_found", message: "Content was not found." });
  }
}
