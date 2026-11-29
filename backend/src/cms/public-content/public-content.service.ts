import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { PublicContentQueryDto } from "./public-content.dto";
@Injectable()
export class PublicContentService {
  constructor(private readonly p: PrismaService) {}
  async list(query: PublicContentQueryDto) {
    const where = {
      status: "PUBLISHED",
      ...(query.locale ? { locale: query.locale } : {}),
      ...(query.contentType ? { contentItem: { contentType: { code: query.contentType } } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" as const } },
              { plainText: { contains: query.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const contentIds = await this.filteredContentIds(query);
    const rows = await this.p.cmsContentRevision.findMany({
      where: { ...where, ...(contentIds ? { contentItemId: { in: contentIds } } : {}) },
      include: { contentItem: { include: { contentType: true } } },
      orderBy: query.sort === "title" ? { title: "asc" } : { publishedAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return { data: rows.map((r) => this.summary(r)), meta: { page: query.page, limit: query.limit } };
  }
  async slug(slug: string, locale?: string) {
    const r = await this.p.cmsContentRevision.findFirst({
      where: { slug, status: "PUBLISHED", ...(locale ? { locale } : {}) },
      include: {
        contentItem: { include: { contentType: true, categories: { include: { category: true } }, tags: { include: { tag: true } } } },
        sources: { where: { isInternal: false } },
      },
    });
    if (!r) throw new NotFoundException();
    const [seo, media, associations] = await Promise.all([
      this.p.cmsContentSeo.findUnique({ where: { contentRevisionId: r.id } }),
      this.p.cmsContentMedia.findMany({ where: { contentRevisionId: r.id }, orderBy: { displayOrder: "asc" } }),
      this.p.cmsContentExamAssociation.findMany({ where: { contentRevisionId: r.id }, orderBy: { createdAt: "asc" } }),
    ]);
    return {
      data: {
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        body: r.body,
        locale: r.locale,
        content_type: r.contentItem.contentType.code,
        categories: r.contentItem.categories.map((entry) => ({
          id: entry.category.id,
          name: entry.category.name,
          slug: entry.category.slug,
          is_primary: entry.isPrimary,
        })),
        tags: r.contentItem.tags.map((entry) => ({ id: entry.tag.id, name: entry.tag.name, slug: entry.tag.slug })),
        sources: r.sources,
        seo,
        media,
        exam_associations: associations,
        published_at: r.publishedAt,
      },
    };
  }
  async id(id: string) {
    const item = await this.p.cmsContentItem.findUnique({
      where: { id },
      include: { revisions: { where: { status: "PUBLISHED" }, take: 1, orderBy: { publishedAt: "desc" } } },
    });
    if (!item?.revisions[0]) throw new NotFoundException();
    return { data: item.revisions[0] };
  }
  async exam(examId: string, query: PublicContentQueryDto) {
    if (!(await this.p.exam.findFirst({ where: { id: examId, status: "ACTIVE" }, select: { id: true } }))) throw new NotFoundException();
    const associations = await this.p.cmsContentExamAssociation.findMany({ where: { examId }, select: { contentRevisionId: true } });
    return this.listByRevisionIds(
      associations.map((a) => a.contentRevisionId),
      query,
    );
  }
  private async listByRevisionIds(ids: string[], query: PublicContentQueryDto) {
    const rows = await this.p.cmsContentRevision.findMany({
      where: { id: { in: ids }, status: "PUBLISHED", ...(query.locale ? { locale: query.locale } : {}) },
      include: { contentItem: { include: { contentType: true } } },
      orderBy: { publishedAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return {
      data: rows.map((r) => this.summary(r)),
      meta: { page: query.page, limit: query.limit },
    };
  }
  private summary(r: {
    slug: string;
    title: string;
    summary: string | null;
    locale: string;
    publishedAt: Date | null;
    contentItem: { contentType: { code: string } };
  }) {
    return {
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      locale: r.locale,
      content_type: r.contentItem.contentType.code,
      published_at: r.publishedAt,
    };
  }
  private async filteredContentIds(query: PublicContentQueryDto) {
    if (!query.category && !query.tag) return undefined;
    const [categories, tags] = await Promise.all([
      query.category ? this.p.cmsContentCategory.findMany({ where: { categoryId: query.category }, select: { contentItemId: true } }) : [],
      query.tag ? this.p.cmsContentTag.findMany({ where: { tagId: query.tag }, select: { contentItemId: true } }) : [],
    ]);
    const categoryIds = new Set(categories.map((entry) => entry.contentItemId));
    const tagIds = new Set(tags.map((entry) => entry.contentItemId));
    return [...(query.category && query.tag ? [...categoryIds].filter((id) => tagIds.has(id)) : query.category ? categoryIds : tagIds)];
  }
}
