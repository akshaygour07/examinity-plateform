import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { PublishingController } from "./publishing.controller";
import { PublishingManagementController } from "./publishing-management.controller";
import { PublishingService } from "./publishing.service";
@Module({ imports: [AuditModule], controllers: [PublishingController, PublishingManagementController], providers: [PublishingService] })
export class PublishingModule {}
