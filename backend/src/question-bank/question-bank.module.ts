import { Module } from "@nestjs/common";
import { QuestionsModule } from "./questions/questions.module";
import { QuestionCatalogModule } from "./catalog/catalog.module";
import { QuestionImportsModule } from "./imports/imports.module";
import { QuestionBankWorkflowModule } from "./workflow/workflow.module";

@Module({ imports: [QuestionsModule, QuestionBankWorkflowModule, QuestionCatalogModule, QuestionImportsModule] })
export class QuestionBankModule {}
