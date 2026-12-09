import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { LanguagesController } from "./languages.controller";
import { LanguagesService } from "./languages.service";
import { QuestionsController } from "./questions.controller";
import { QuestionsService } from "./questions.service";
import { SearchController } from "./search.controller";
import { VersionsController } from "./versions.controller";
import { VersionsService } from "./versions.service";
import { QuestionBankIntegrationsModule } from "../integrations/integrations.module";

@Module({
  imports: [AuditModule, QuestionBankIntegrationsModule],
  controllers: [QuestionsController, VersionsController, LanguagesController, SearchController],
  providers: [QuestionsService, VersionsService, LanguagesService],
})
export class QuestionsModule {}
