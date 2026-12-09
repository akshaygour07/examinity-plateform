import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { ContentModule } from "../content/content.module";
import { CmsRevisionsController } from "./revisions.controller";
import { RevisionsService } from "./revisions.service";
@Module({ imports: [AuditModule, ContentModule], controllers: [CmsRevisionsController], providers: [RevisionsService] })
export class RevisionsModule {}
