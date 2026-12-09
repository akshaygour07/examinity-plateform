import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { ContentTypesController } from "./content-types.controller";
import { ContentTypesService } from "./content-types.service";
@Module({ imports: [AuditModule], controllers: [ContentTypesController], providers: [ContentTypesService] })
export class ContentTypesModule {}
