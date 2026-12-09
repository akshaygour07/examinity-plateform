import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionCatalogController } from "./catalog.controller";
import { QuestionCatalogService } from "./catalog.service";
@Module({ imports: [AuditModule], controllers: [QuestionCatalogController], providers: [QuestionCatalogService] })
export class QuestionCatalogModule {}
