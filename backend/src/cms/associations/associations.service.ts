import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { ReplaceAssociationsDto } from "./associations.dto";
@Injectable()
export class AssociationsService {
  constructor(private readonly p: PrismaService) {}
  async references(search?: string) {
    return {
      data: await this.p.exam.findMany({
        where: { status: "ACTIVE", ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}) },
        include: { cycles: true },
        take: 50,
      }),
    };
  }
  async list(revisionId: string) {
    return { data: await this.p.cmsContentExamAssociation.findMany({ where: { contentRevisionId: revisionId } }) };
  }
  async replace(revisionId: string, d: ReplaceAssociationsDto) {
    const revision = await this.p.cmsContentRevision.findUnique({ where: { id: revisionId } });
    if (!revision) throw new NotFoundException();
    const ids = d.items.map((x) => x.examId);
    if ((await this.p.exam.count({ where: { id: { in: ids }, status: "ACTIVE" } })) !== ids.length)
      throw new NotFoundException({ code: "exam_reference_not_found" });
    await this.p.$transaction([
      this.p.cmsContentExamAssociation.deleteMany({ where: { contentRevisionId: revisionId } }),
      this.p.cmsContentExamAssociation.createMany({
        data: d.items.map((x) => ({ ...x, contentRevisionId: revisionId, isPrimary: x.isPrimary ?? false })),
      }),
    ]);
    return this.list(revisionId);
  }
}
