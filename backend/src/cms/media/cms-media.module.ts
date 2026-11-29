import { Module } from "@nestjs/common";
import { CmsMediaController } from "./cms-media.controller";
import { CmsMediaService } from "./cms-media.service";
@Module({ controllers: [CmsMediaController], providers: [CmsMediaService] })
export class CmsMediaModule {}
