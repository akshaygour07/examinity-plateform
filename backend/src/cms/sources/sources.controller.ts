import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { SourceDto } from "./source.dto";
import { SourcesService } from "./sources.service";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms")
export class SourcesController {
  constructor(private readonly service: SourcesService) {}
  @Get("revisions/:revisionId/sources") @RequirePermissions("cms.source.read") list(@Param("revisionId", ParseUUIDPipe) id: string) {
    return this.service.list(id);
  }
  @Post("revisions/:revisionId/sources") @RequirePermissions("cms.source.manage") create(
    @Param("revisionId", ParseUUIDPipe) id: string,
    @Body() dto: SourceDto,
  ) {
    return this.service.create(id, dto);
  }
  @Patch("sources/:sourceId") @RequirePermissions("cms.source.manage") update(
    @Param("sourceId", ParseUUIDPipe) id: string,
    @Body() dto: SourceDto,
  ) {
    return this.service.update(id, dto);
  }
  @Delete("sources/:sourceId") @RequirePermissions("cms.source.manage") remove(@Param("sourceId", ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
