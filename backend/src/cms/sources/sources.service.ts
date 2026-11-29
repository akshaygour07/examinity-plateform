import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { SourceDto } from "./source.dto";
@Injectable()
export class SourcesService {
  constructor(private readonly prisma: PrismaService) {}
  async list(revisionId: string) {
    await this.assertRevision(revisionId);
    return {
      data: await this.prisma.cmsContentSource.findMany({ where: { contentRevisionId: revisionId }, orderBy: { createdAt: "asc" } }),
    };
  }
  async create(revisionId: string, dto: SourceDto) {
    await this.assertRevision(revisionId);
    return {
      data: await this.prisma.cmsContentSource.create({
        data: {
          contentRevisionId: revisionId,
          ...dto,
          sourceDate: dto.sourceDate ? new Date(dto.sourceDate) : undefined,
          accessedAt: dto.accessedAt ? new Date(dto.accessedAt) : undefined,
        },
      }),
    };
  }
  async update(id: string, dto: SourceDto) {
    await this.get(id);
    return {
      data: await this.prisma.cmsContentSource.update({
        where: { id },
        data: {
          ...dto,
          sourceDate: dto.sourceDate ? new Date(dto.sourceDate) : undefined,
          accessedAt: dto.accessedAt ? new Date(dto.accessedAt) : undefined,
        },
      }),
    };
  }
  async remove(id: string) {
    await this.get(id);
    await this.prisma.cmsContentSource.delete({ where: { id } });
    return { data: { id, deleted: true } };
  }
  private async assertRevision(id: string) {
    if (!(await this.prisma.cmsContentRevision.findUnique({ where: { id }, select: { id: true } })))
      throw new NotFoundException({ code: "revision_not_found", message: "Revision was not found." });
  }
  private async get(id: string) {
    const source = await this.prisma.cmsContentSource.findUnique({ where: { id } });
    if (!source) throw new NotFoundException({ code: "source_not_found", message: "Source was not found." });
    return source;
  }
}
