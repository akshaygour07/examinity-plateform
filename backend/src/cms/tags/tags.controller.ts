import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { RequirePermissions } from "../../auth/authorization";
import { TagsService } from "./tags.service";
import { TagDto } from "./tags.dto";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/tags")
export class TagsController {
  constructor(private readonly s: TagsService) {}
  @Get() @RequirePermissions("cms.tag.read") list() {
    return this.s.list();
  }
  @Post() @RequirePermissions("cms.tag.manage") create(@Body() d: TagDto) {
    return this.s.save(undefined, d);
  }
  @Patch(":id") @RequirePermissions("cms.tag.manage") update(@Param("id", ParseUUIDPipe) id: string, @Body() d: TagDto) {
    return this.s.save(id, d);
  }
  @Post(":id/deactivate") @RequirePermissions("cms.tag.manage") deactivate(@Param("id", ParseUUIDPipe) id: string) {
    return this.s.deactivate(id);
  }
}
