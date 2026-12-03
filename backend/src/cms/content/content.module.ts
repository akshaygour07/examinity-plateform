import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { CmsContentController } from "./content.controller";
import { ContentService } from "./content.service";
@Module({ imports: [AuditModule], controllers: [CmsContentController], providers: [ContentService], exports: [ContentService] })
export class ContentModule {}
