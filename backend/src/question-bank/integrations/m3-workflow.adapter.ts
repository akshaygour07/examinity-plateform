import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

/**
 * M3 currently exposes workflows only for CMS revision IDs. This boundary keeps
 * Question Bank independent of that implementation until M3 exposes the
 * required generic external-resource workflow contract.
 */
@Injectable()
export class M3WorkflowAdapter {
  constructor(private readonly prisma: PrismaService) {}

  async startWorkflow(resourceId: string, submittedBy: string) {
    return this.prisma.cmsExternalWorkflow.upsert({
      where: { resourceType_resourceId: { resourceType: "QUESTION_VERSION", resourceId } },
      create: {
        resourceType: "QUESTION_VERSION",
        resourceId,
        workflowType: "QUESTION_REVIEW",
        state: "SUBMITTED",
        submittedByUserId: submittedBy,
      },
      update: { state: "SUBMITTED", assignedToUserId: null, submittedByUserId: submittedBy },
    });
  }

  assignReviewer(workflowId: string, reviewerUserId: string) {
    return this.prisma.cmsExternalWorkflow.update({
      where: { id: workflowId },
      data: { state: "UNDER_REVIEW", assignedToUserId: reviewerUserId },
    });
  }

  decision(workflowId: string, state: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED") {
    return this.prisma.cmsExternalWorkflow.update({ where: { id: workflowId }, data: { state } });
  }
}
