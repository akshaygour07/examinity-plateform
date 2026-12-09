import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { CmsMediaController } from "./cms-media.controller";
import { CmsMediaService } from "./cms-media.service";
@Module({ imports: [AuditModule], controllers: [CmsMediaController], providers: [CmsMediaService] })
export class CmsMediaModule {}
