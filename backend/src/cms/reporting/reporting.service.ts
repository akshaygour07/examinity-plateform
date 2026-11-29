import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
@Injectable()
export class ReportingService {
  constructor(private readonly prisma: PrismaService) {}
  async dashboard() {
    const [totalContent, draft, published, scheduled, review, verification, approval, overdue, recent, byType, workflow] =
      await Promise.all([
        this.prisma.cmsContentItem.count({ where: { deletedAt: null } }),
        this.prisma.cmsContentRevision.count({ where: { status: "DRAFT" } }),
        this.prisma.cmsContentRevision.count({ where: { status: "PUBLISHED" } }),
        this.prisma.cmsScheduledPublication.count({ where: { status: "PENDING" } }),
        this.prisma.cmsWorkflowTask.count({ where: { taskType: "REVIEW", status: "OPEN" } }),
        this.prisma.cmsWorkflowTask.count({ where: { taskType: "VERIFICATION", status: "OPEN" } }),
        this.prisma.cmsWorkflowTask.count({ where: { taskType: "APPROVAL", status: "OPEN" } }),
        this.prisma.cmsWorkflowTask.count({ where: { status: "OPEN", dueAt: { lt: new Date() } } }),
        this.prisma.cmsContentRevision.findMany({
          where: { status: "PUBLISHED" },
          select: { id: true, title: true, slug: true, locale: true, publishedAt: true },
          orderBy: { publishedAt: "desc" },
          take: 10,
        }),
        this.prisma.cmsContentItem.groupBy({ by: ["contentTypeId"], _count: { _all: true } }),
        this.prisma.cmsWorkflowInstance.groupBy({ by: ["state"], _count: { _all: true } }),
      ]);
    return {
      data: {
        total_content_items: totalContent,
        draft_count: draft,
        published_count: published,
        scheduled_count: scheduled,
        pending_review_count: review,
        pending_verification_count: verification,
        pending_approval_count: approval,
        overdue_assigned_task_count: overdue,
        recently_published: recent,
        content_production_by_type: byType,
        workflow_counts_by_state: workflow,
      },
    };
  }
  async production() {
    return {
      data: await this.prisma.cmsContentRevision.groupBy({
        by: ["createdByUserId", "status"],
        _count: { _all: true },
        orderBy: { _count: { createdByUserId: "desc" } },
      }),
    };
  }
  async workflow() {
    return { data: await this.prisma.cmsWorkflowTask.groupBy({ by: ["taskType", "status"], _count: { _all: true } }) };
  }
  async publications(contentItemId?: string) {
    return {
      data: await this.prisma.cmsPublication.findMany({ where: contentItemId ? { contentItemId } : {}, orderBy: { publishedAt: "desc" } }),
    };
  }
}
