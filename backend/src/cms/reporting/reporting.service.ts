import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
@Injectable()
export class ReportingService {
  constructor(private readonly prisma: PrismaService) {}
  async dashboard() {
    const [contentByStatus, revisionByStatus, pendingTasks, scheduled] = await Promise.all([
      this.prisma.cmsContentItem.groupBy({ by: ["status"], _count: { _all: true } }),
      this.prisma.cmsContentRevision.groupBy({ by: ["status"], _count: { _all: true } }),
      this.prisma.cmsWorkflowTask.count({ where: { status: "OPEN" } }),
      this.prisma.cmsScheduledPublication.count({ where: { status: "PENDING" } }),
    ]);
    return {
      data: {
        content_by_status: contentByStatus,
        revision_by_status: revisionByStatus,
        pending_tasks: pendingTasks,
        scheduled_publications: scheduled,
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
