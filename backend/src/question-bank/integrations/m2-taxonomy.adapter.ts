import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

export type QuestionClassificationInput = {
  exam_id: string;
  exam_cycle_id?: string;
  subject_id: string;
  topic_id: string;
  chapter_id?: string;
};

/** Boundary for the M2 taxonomy contract while both modules are in this monolith. */
@Injectable()
export class M2TaxonomyAdapter {
  constructor(private readonly prisma: PrismaService) {}

  async validateClassifications(items: QuestionClassificationInput[]) {
    for (const item of items) {
      const [exam, cycle, subject, topic] = await Promise.all([
        this.prisma.exam.findFirst({ where: { id: item.exam_id, status: "ACTIVE", archivedAt: null } }),
        item.exam_cycle_id
          ? this.prisma.examCycle.findFirst({ where: { id: item.exam_cycle_id, examId: item.exam_id, archivedAt: null } })
          : Promise.resolve(true),
        this.prisma.syllabusSubject.findFirst({
          where: { id: item.subject_id, paper: { stage: { version: { syllabus: { cycle: { examId: item.exam_id } } } } } },
        }),
        this.prisma.syllabusTopic.findFirst({ where: { id: item.topic_id, syllabusSubjectId: item.subject_id, status: "ACTIVE" } }),
      ]);
      if (!exam || !cycle || !subject || !topic)
        throw new UnprocessableEntityException({
          code: "QUESTION_INVALID_TAXONOMY",
          message: "The examination, cycle, subject, or topic reference is invalid.",
        });
    }
  }
}
