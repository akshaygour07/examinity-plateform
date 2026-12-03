import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { AdminActivityController } from "./admin-activity.controller";
import { AdminProfileController } from "./admin-profile.controller";
import { AdminReadService } from "./admin-read.service";

@Module({
  imports: [AuditModule],
  controllers: [AdminActivityController, AdminProfileController],
  providers: [AdminReadService],
})
export class AdminModule {}
