import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { ReportingService } from "./reporting.service";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms")
export class ReportingController {
  constructor(private readonly service: ReportingService) {}
  @Get("dashboard") @RequirePermissions("cms.dashboard.read") dashboard() {
    return this.service.dashboard();
  }
  @Get("reports/content-production") @RequirePermissions("cms.report.read") production() {
    return this.service.production();
  }
  @Get("reports/workflow-performance") @RequirePermissions("cms.report.read") workflow() {
    return this.service.workflow();
  }
  @Get("reports/publication-history") @RequirePermissions("cms.report.read") publications(@Query("contentItemId") id?: string) {
    return this.service.publications(id);
  }
}
