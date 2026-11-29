import { Module } from "@nestjs/common";
import { PublishingController } from "./publishing.controller";
import { PublishingManagementController } from "./publishing-management.controller";
import { PublishingService } from "./publishing.service";
@Module({ controllers: [PublishingController, PublishingManagementController], providers: [PublishingService] })
export class PublishingModule {}
