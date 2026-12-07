import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionImportsController } from "./imports.controller";
import { QuestionImportsService } from "./imports.service";
@Module({ imports: [AuditModule], controllers: [QuestionImportsController], providers: [QuestionImportsService] })
export class QuestionImportsModule {}
