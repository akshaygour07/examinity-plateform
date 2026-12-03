import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { SeoController } from "./seo.controller";
import { SeoService } from "./seo.service";
@Module({ imports: [AuditModule], controllers: [SeoController], providers: [SeoService] })
export class SeoModule {}
