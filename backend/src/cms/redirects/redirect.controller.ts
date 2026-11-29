import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { RequirePermissions } from "../../auth/authorization";
import { RedirectDto } from "./redirect.dto";
import { RedirectService } from "./redirect.service";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/redirects")
export class RedirectController {
  constructor(private readonly service: RedirectService) {}
  @Get() @RequirePermissions("cms.redirect.read") async list() {
    return this.service.list();
  }
  @Post() @RequirePermissions("cms.redirect.manage") async create(@Body() d: RedirectDto) {
    return this.service.create(d);
  }
  @Patch(":id") @RequirePermissions("cms.redirect.manage") async update(@Param("id", ParseUUIDPipe) id: string, @Body() d: RedirectDto) {
    return this.service.update(id, d);
  }
  @Delete(":id") @RequirePermissions("cms.redirect.manage") async remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.deactivate(id);
  }
}
