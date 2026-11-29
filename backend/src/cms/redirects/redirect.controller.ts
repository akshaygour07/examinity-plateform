import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { RequirePermissions } from "../../auth/authorization";
import { PrismaService } from "../../database/prisma.service";
import { RedirectDto } from "./redirect.dto";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/redirects")
export class RedirectController {
  constructor(private readonly p: PrismaService) {}
  @Get() @RequirePermissions("cms.redirect.read") async list() {
    return { data: await this.p.cmsUrlRedirect.findMany() };
  }
  @Post() @RequirePermissions("cms.redirect.manage") async create(@Body() d: RedirectDto) {
    return { data: await this.p.cmsUrlRedirect.create({ data: d }) };
  }
  @Patch(":id") @RequirePermissions("cms.redirect.manage") async update(@Param("id", ParseUUIDPipe) id: string, @Body() d: RedirectDto) {
    return { data: await this.p.cmsUrlRedirect.update({ where: { id }, data: d }) };
  }
  @Delete(":id") @RequirePermissions("cms.redirect.manage") async remove(@Param("id", ParseUUIDPipe) id: string) {
    return { data: await this.p.cmsUrlRedirect.update({ where: { id }, data: { isActive: false } }) };
  }
}
