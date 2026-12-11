import { Module } from "@nestjs/common";
import { QuestionsModule } from "./questions/questions.module";
import { QuestionCatalogModule } from "./catalog/catalog.module";
import { QuestionImportsModule } from "./imports/imports.module";
import { QuestionBankWorkflowModule } from "./workflow/workflow.module";
import { QuestionAnalyticsModule } from "./analytics/analytics.module";
import { QuestionBankIntegrationsModule } from "./integrations/integrations.module";
import { QuestionConsumersModule } from "./consumers/consumers.module";
import { QuestionBankConfigurationModule } from "./configuration/configuration.module";

@Module({
  imports: [
    QuestionBankIntegrationsModule,
    QuestionsModule,
    QuestionBankWorkflowModule,
    QuestionCatalogModule,
    QuestionImportsModule,
    QuestionAnalyticsModule,
    QuestionConsumersModule,
    QuestionBankConfigurationModule,
  ],
})
export class QuestionBankModule {}
