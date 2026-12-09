import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionAnalyticsController } from "./analytics.controller";
import { QuestionAnalyticsService } from "./analytics.service";

@Module({ imports: [AuditModule], controllers: [QuestionAnalyticsController], providers: [QuestionAnalyticsService] })
export class QuestionAnalyticsModule {}
