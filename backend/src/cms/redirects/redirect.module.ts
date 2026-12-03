import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { RedirectController } from "./redirect.controller";
import { RedirectService } from "./redirect.service";
@Module({ imports: [AuditModule], controllers: [RedirectController], providers: [RedirectService] })
export class RedirectModule {}
