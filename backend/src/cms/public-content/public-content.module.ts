import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { PublicContentController } from "./public-content.controller";
import { PublicContentService } from "./public-content.service";
@Module({ imports: [AuditModule], controllers: [PublicContentController], providers: [PublicContentService] })
export class PublicContentModule {}
