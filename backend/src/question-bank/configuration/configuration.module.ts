import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionBankConfigurationController } from "./configuration.controller";
import { QuestionBankConfigurationService } from "./configuration.service";
@Module({ imports: [AuditModule], controllers: [QuestionBankConfigurationController], providers: [QuestionBankConfigurationService] })
export class QuestionBankConfigurationModule {}
