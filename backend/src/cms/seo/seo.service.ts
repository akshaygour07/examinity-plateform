import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { SeoDto } from "./seo.dto";

@Injectable()
export class SeoService {
  constructor(private readonly prisma: PrismaService) {}

  async get(revisionId: string) {
    await this.assertRevision(revisionId);
    return { data: await this.prisma.cmsContentSeo.findUnique({ where: { contentRevisionId: revisionId } }) };
  }

  async upsert(revisionId: string, dto: SeoDto) {
    await this.assertRevision(revisionId);
    return {
      data: await this.prisma.cmsContentSeo.upsert({
        where: { contentRevisionId: revisionId },
        create: { contentRevisionId: revisionId, ...dto },
        update: dto,
      }),
    };
  }

  private async assertRevision(id: string) {
    if (!(await this.prisma.cmsContentRevision.findUnique({ where: { id }, select: { id: true } })))
      throw new NotFoundException({ code: "revision_not_found", message: "Revision was not found." });
  }
}
