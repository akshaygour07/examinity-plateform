import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { PublicContentQueryDto } from "./public-content.dto";
import { sanitizeEditorDocument } from "../content/editor-document";

@Injectable()
export class PublicContentService {
  constructor(private readonly p: PrismaService) {}

  async list(query: PublicContentQueryDto) {
    const activeRevisionIds = await this.activePublishedRevisionIds();
    if (!activeRevisionIds.length) return { data: [], meta: { page: query.page, limit: query.limit, total: 0 } };
    const where = {
      id: { in: activeRevisionIds },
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
    const filteredWhere = { ...where, ...(contentIds ? { contentItemId: { in: contentIds } } : {}) };
    const [rows, total] = await Promise.all([
      this.p.cmsContentRevision.findMany({
        where: filteredWhere,
        include: { contentItem: { include: { contentType: true } } },
        orderBy: query.sort === "title" ? { title: "asc" } : { publishedAt: "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.p.cmsContentRevision.count({ where: filteredWhere }),
    ]);
    return { data: rows.map((r) => this.summary(r)), meta: { page: query.page, limit: query.limit, total } };
  }

  async slug(slug: string, locale?: string) {
    const activeRevisionIds = await this.activePublishedRevisionIds();
    const revision = activeRevisionIds.length
      ? await this.p.cmsContentRevision.findFirst({
          where: { id: { in: activeRevisionIds }, slug, status: "PUBLISHED", ...(locale ? { locale } : {}) },
          include: {
            contentItem: { include: { contentType: true, categories: { include: { category: true } }, tags: { include: { tag: true } } } },
            sources: { where: { isInternal: false } },
          },
        })
      : null;
    if (!revision) throw new NotFoundException({ code: "published_content_not_found", message: "Published content was not found." });
    return this.detail(revision);
  }

  async id(id: string) {
    const item = await this.p.cmsContentItem.findFirst({
      where: { id, deletedAt: null, archivedAt: null, publishedRevisionId: { not: null } },
      select: { publishedRevisionId: true },
    });
    if (!item?.publishedRevisionId)
      throw new NotFoundException({ code: "published_content_not_found", message: "Published content was not found." });
    const revision = await this.p.cmsContentRevision.findFirst({
      where: { id: item.publishedRevisionId, status: "PUBLISHED" },
      include: {
        contentItem: { include: { contentType: true, categories: { include: { category: true } }, tags: { include: { tag: true } } } },
        sources: { where: { isInternal: false } },
      },
    });
    if (!revision) throw new NotFoundException({ code: "published_content_not_found", message: "Published content was not found." });
    return this.detail(revision);
  }

  async exam(examId: string, query: PublicContentQueryDto) {
    if (!(await this.p.exam.findFirst({ where: { id: examId, status: "ACTIVE" }, select: { id: true } }))) throw new NotFoundException();
    const [associations, activeRevisionIds] = await Promise.all([
      this.p.cmsContentExamAssociation.findMany({ where: { examId }, select: { contentRevisionId: true } }),
      this.activePublishedRevisionIds(),
    ]);
    const activeIds = new Set(activeRevisionIds);
    return this.listByRevisionIds(
      associations.map((association) => association.contentRevisionId).filter((revisionId) => activeIds.has(revisionId)),
      query,
    );
  }

  private async detail(revision: {
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    body: unknown;
    locale: string;
    publishedAt: Date | null;
    contentItem: {
      id: string;
      contentType: { code: string };
      categories: Array<{ category: { id: string; name: string; slug: string }; isPrimary: boolean }>;
      tags: Array<{ tag: { id: string; name: string; slug: string } }>;
    };
    sources: Array<{
      id: string;
      sourceName: string;
      sourceUrl: string | null;
      sourceDate: Date | null;
      accessedAt: Date | null;
      referenceNotes: string | null;
    }>;
  }) {
    const [seo, media, associations] = await Promise.all([
      this.p.cmsContentSeo.findUnique({ where: { contentRevisionId: revision.id } }),
      this.p.cmsContentMedia.findMany({ where: { contentRevisionId: revision.id }, orderBy: { displayOrder: "asc" } }),
      this.p.cmsContentExamAssociation.findMany({ where: { contentRevisionId: revision.id }, orderBy: { createdAt: "asc" } }),
    ]);
    return {
      data: {
        id: revision.contentItem.id,
        slug: revision.slug,
        title: revision.title,
        summary: revision.summary,
        body: sanitizeEditorDocument(revision.body),
        locale: revision.locale,
        content_type: revision.contentItem.contentType.code,
        categories: revision.contentItem.categories.map((entry) => ({
          id: entry.category.id,
          name: entry.category.name,
          slug: entry.category.slug,
          is_primary: entry.isPrimary,
        })),
        tags: revision.contentItem.tags.map((entry) => ({ id: entry.tag.id, name: entry.tag.name, slug: entry.tag.slug })),
        sources: revision.sources,
        seo,
        media: media.map((entry) => ({
          media_id: entry.mediaId,
          usage_type: entry.usageType,
          alt_text: entry.altText,
          caption: entry.caption,
          display_order: entry.displayOrder,
        })),
        exam_associations: associations.map((entry) => ({
          exam_id: entry.examId,
          exam_cycle_id: entry.examCycleId,
          stage_id: entry.stageId,
          paper_id: entry.paperId,
          topic_id: entry.topicId,
          association_type: entry.associationType,
          is_primary: entry.isPrimary,
        })),
        published_at: revision.publishedAt,
      },
    };
  }

  private async listByRevisionIds(ids: string[], query: PublicContentQueryDto) {
    if (!ids.length) return { data: [], meta: { page: query.page, limit: query.limit, total: 0 } };
    const where = { id: { in: ids }, status: "PUBLISHED", ...(query.locale ? { locale: query.locale } : {}) };
    const [rows, total] = await Promise.all([
      this.p.cmsContentRevision.findMany({
        where,
        include: { contentItem: { include: { contentType: true } } },
        orderBy: { publishedAt: "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.p.cmsContentRevision.count({ where }),
    ]);
    return { data: rows.map((r) => this.summary(r)), meta: { page: query.page, limit: query.limit, total } };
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

  private async activePublishedRevisionIds() {
    const items = await this.p.cmsContentItem.findMany({
      where: { publishedRevisionId: { not: null }, deletedAt: null, archivedAt: null },
      select: { publishedRevisionId: true },
    });
    return items.flatMap((item) => (item.publishedRevisionId ? [item.publishedRevisionId] : []));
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
