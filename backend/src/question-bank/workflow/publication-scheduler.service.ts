import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { AuditAction } from "../../audit/audit-actions";
import { AuditService } from "../../audit/audit.service";
import { PrismaService } from "../../database/prisma.service";

/** Promotes due scheduled publications using idempotent status transitions. */
@Injectable()
export class QuestionPublicationScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QuestionPublicationScheduler.name);
  private timer?: NodeJS.Timeout;
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => void this.publishDue(), 60_000);
    void this.publishDue();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  private async publishDue() {
    try {
      const due = await this.prisma.questionBankPublication.findMany({
        where: { publicationStatus: "SCHEDULED", scheduledAt: { lte: new Date() } },
        take: 100,
      });
      for (const publication of due) await this.publishOne(publication.id);
    } catch {
      this.logger.error("Question publication scheduler failed; due publications will be retried.");
    }
  }
  private async publishOne(id: string) {
    await this.prisma.$transaction(async (tx) => {
      const publication = await tx.questionBankPublication.findUnique({ where: { id } });
      if (!publication || publication.publicationStatus !== "SCHEDULED" || !publication.scheduledAt || publication.scheduledAt > new Date())
        return;
      const claimed = await tx.questionBankPublication.updateMany({
        where: { id, publicationStatus: "SCHEDULED" },
        data: { publicationStatus: "PUBLISHED", publishedAt: new Date() },
      });
      if (!claimed.count) return;
      await tx.questionBankVersion.update({
        where: { id: publication.questionVersionId },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
      await tx.questionBankQuestion.update({
        where: { id: publication.questionId },
        data: { status: "PUBLISHED", currentPublishedVersionId: publication.questionVersionId },
      });
      await this.audit.record(
        {
          actorUserId: publication.publishedByUserId,
          action: AuditAction.QUESTION_PUBLISHED,
          resourceType: "question_publication",
          resourceId: publication.id,
          requestId: "question-publication-scheduler",
          result: "SUCCESS",
          metadata: { scheduled: true, question_id: publication.questionId },
        },
        tx,
      );
    });
  }
}
