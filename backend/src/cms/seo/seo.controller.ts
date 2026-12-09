import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { RequirePermissions } from "../../auth/authorization";
import { SeoDto } from "./seo.dto";
import { SeoService } from "./seo.service";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/revisions")
export class SeoController {
  constructor(private readonly service: SeoService) {}
  @Get(":revisionId/seo") @RequirePermissions("cms.seo.read") async get(@Param("revisionId", ParseUUIDPipe) id: string) {
    return this.service.get(id);
  }
  @Put(":revisionId/seo") @RequirePermissions("cms.seo.manage") async put(
    @Param("revisionId", ParseUUIDPipe) id: string,
    @Body() d: SeoDto,
  ) {
    return this.service.upsert(id, d);
  }
}
