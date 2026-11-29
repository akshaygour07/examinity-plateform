import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
@Injectable()
export class PublicContentService {
  constructor(private readonly p: PrismaService) {}
  async list(locale?: string) {
    const rows = await this.p.cmsContentRevision.findMany({
      where: { status: "PUBLISHED", ...(locale ? { locale } : {}) },
      include: { contentItem: { include: { contentType: true } } },
      orderBy: { publishedAt: "desc" },
    });
    return {
      data: rows.map((r) => ({
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        locale: r.locale,
        content_type: r.contentItem.contentType.code,
        published_at: r.publishedAt,
      })),
    };
  }
  async slug(slug: string, locale?: string) {
    const r = await this.p.cmsContentRevision.findFirst({
      where: { slug, status: "PUBLISHED", ...(locale ? { locale } : {}) },
      include: { contentItem: { include: { contentType: true } } },
    });
    if (!r) throw new NotFoundException();
    return {
      data: {
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        body: r.body,
        locale: r.locale,
        content_type: r.contentItem.contentType.code,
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
  async exam(examId: string, locale?: string) {
    const associations = await this.p.cmsContentExamAssociation.findMany({ where: { examId }, select: { contentRevisionId: true } });
    return this.listByRevisionIds(
      associations.map((a) => a.contentRevisionId),
      locale,
    );
  }
  private async listByRevisionIds(ids: string[], locale?: string) {
    const rows = await this.p.cmsContentRevision.findMany({
      where: { id: { in: ids }, status: "PUBLISHED", ...(locale ? { locale } : {}) },
      include: { contentItem: { include: { contentType: true } } },
      orderBy: { publishedAt: "desc" },
    });
    return {
      data: rows.map((r) => ({
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        locale: r.locale,
        content_type: r.contentItem.contentType.code,
        published_at: r.publishedAt,
      })),
    };
  }
}
