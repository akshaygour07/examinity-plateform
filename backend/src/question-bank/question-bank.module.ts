import { Module } from "@nestjs/common";
import { QuestionsModule } from "./questions/questions.module";
import { QuestionBankWorkflowModule } from "./workflow/workflow.module";

@Module({ imports: [QuestionsModule, QuestionBankWorkflowModule] })
export class QuestionBankModule {}
