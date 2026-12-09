import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { RequirePermissions } from "../../auth/authorization";
import { CategoriesService } from "./categories.service";
import { CategoryDto } from "./categories.dto";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/categories")
export class CategoriesController {
  constructor(private readonly s: CategoriesService) {}
  @Get() @RequirePermissions("cms.category.read") list() {
    return this.s.list();
  }
  @Post() @RequirePermissions("cms.category.manage") create(@Body() d: CategoryDto) {
    return this.s.save(undefined, d);
  }
  @Get(":id") @RequirePermissions("cms.category.read") get(@Param("id", ParseUUIDPipe) id: string) {
    return this.s.get(id);
  }
  @Patch(":id") @RequirePermissions("cms.category.manage") update(@Param("id", ParseUUIDPipe) id: string, @Body() d: CategoryDto) {
    return this.s.save(id, d);
  }
  @Post(":id/deactivate") @RequirePermissions("cms.category.manage") deactivate(@Param("id", ParseUUIDPipe) id: string) {
    return this.s.deactivate(id);
  }
}
