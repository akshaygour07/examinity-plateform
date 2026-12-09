import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { CmsWorkflowController } from "./workflow.controller";
import { WorkflowService } from "./workflow.service";
@Module({ imports: [AuditModule], controllers: [CmsWorkflowController], providers: [WorkflowService] })
export class WorkflowModule {}
