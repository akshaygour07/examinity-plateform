import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { ReplaceAssociationsDto } from "./associations.dto";
@Injectable()
export class AssociationsService {
  constructor(private readonly p: PrismaService) {}
  async references(search?: string) {
    const where = { status: "ACTIVE", ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}) };
    const exams = await this.p.exam.findMany({ where, include: { cycles: true }, take: 50 });
    return {
      data: exams,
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
    for (const item of d.items) await this.assertReferenceChain(item);
    await this.p.$transaction([
      this.p.cmsContentExamAssociation.deleteMany({ where: { contentRevisionId: revisionId } }),
      this.p.cmsContentExamAssociation.createMany({
        data: d.items.map((x) => ({ ...x, contentRevisionId: revisionId, isPrimary: x.isPrimary ?? false })),
      }),
    ]);
    return this.list(revisionId);
  }
  private async assertReferenceChain(item: ReplaceAssociationsDto["items"][number]) {
    if (item.examCycleId && !(await this.p.examCycle.findFirst({ where: { id: item.examCycleId, examId: item.examId } })))
      throw new NotFoundException({ code: "exam_cycle_reference_not_found" });
    if (
      item.stageId &&
      !(await this.p.examStage.findFirst({ where: { id: item.stageId, patternVersion: { examCycle: { examId: item.examId } } } }))
    )
      throw new NotFoundException({ code: "stage_reference_not_found" });
    if (
      item.paperId &&
      !(await this.p.examPaper.findFirst({
        where: { id: item.paperId, stage: { patternVersion: { examCycle: { examId: item.examId } } } },
      }))
    )
      throw new NotFoundException({ code: "paper_reference_not_found" });
    if (
      item.topicId &&
      !(await this.p.syllabusTopic.findFirst({
        where: { id: item.topicId, subject: { paper: { stage: { version: { syllabus: { examCycle: { examId: item.examId } } } } } } },
      }))
    )
      throw new NotFoundException({ code: "topic_reference_not_found" });
  }
}
