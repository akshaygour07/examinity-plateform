import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { ClassificationService } from "./classification.service";
import { ReplaceCategoriesDto, ReplaceTagsDto } from "./classification.dto";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/content")
export class ClassificationController {
  constructor(private readonly service: ClassificationService) {}
  @Get(":contentId/categories") @RequirePermissions("cms.category.read") categories(@Param("contentId", ParseUUIDPipe) id: string) {
    return this.service.categories(id);
  }
  @Post(":contentId/categories") @RequirePermissions("cms.category.manage") replaceCategories(
    @Param("contentId", ParseUUIDPipe) id: string,
    @Body() dto: ReplaceCategoriesDto,
  ) {
    return this.service.replaceCategories(id, dto);
  }
  @Get(":contentId/tags") @RequirePermissions("cms.tag.read") tags(@Param("contentId", ParseUUIDPipe) id: string) {
    return this.service.tags(id);
  }
  @Put(":contentId/tags") @RequirePermissions("cms.tag.manage") replaceTags(
    @Param("contentId", ParseUUIDPipe) id: string,
    @Body() dto: ReplaceTagsDto,
  ) {
    return this.service.replaceTags(id, dto);
  }
}
