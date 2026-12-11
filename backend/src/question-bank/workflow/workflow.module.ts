import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionBankIntegrationsModule } from "../integrations/integrations.module";
import { QuestionApprovalController } from "./approval.controller";
import { QuestionLifecycleController } from "./lifecycle.controller";
import { QuestionPublicationController } from "./publication.controller";
import { QuestionReviewController } from "./review.controller";
import { QuestionWorkflowService } from "./workflow.service";
import { QuestionPublicationScheduler } from "./publication-scheduler.service";

@Module({
  imports: [AuditModule, QuestionBankIntegrationsModule],
  controllers: [QuestionReviewController, QuestionLifecycleController, QuestionApprovalController, QuestionPublicationController],
  providers: [QuestionWorkflowService, QuestionPublicationScheduler],
})
export class QuestionBankWorkflowModule {}
