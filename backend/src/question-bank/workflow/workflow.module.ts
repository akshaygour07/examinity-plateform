import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionReviewController } from "./review.controller";
import { QuestionReviewService } from "./review.service";

@Module({ imports: [AuditModule], controllers: [QuestionReviewController], providers: [QuestionReviewService] })
export class QuestionBankWorkflowModule {}
