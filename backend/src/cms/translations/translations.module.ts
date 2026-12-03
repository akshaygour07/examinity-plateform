import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { TranslationsController } from "./translations.controller";
import { TranslationsService } from "./translations.service";
@Module({ imports: [AuditModule], controllers: [TranslationsController], providers: [TranslationsService] })
export class TranslationsModule {}
