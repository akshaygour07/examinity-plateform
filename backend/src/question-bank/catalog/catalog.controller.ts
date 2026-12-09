import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { Auth0Guard, type AuthenticatedRequest } from "../../auth/auth0.guard";
import { QuestionCatalogService } from "./catalog.service";
import { CreateTagDto, ListTagsDto, UpdateTagDto } from "./dto/catalog.dto";
@ApiTags("Module 4 Question Bank: catalog")
@ApiBearerAuth()
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("question-bank")
export class QuestionCatalogController {
  constructor(private readonly service: QuestionCatalogService) {}
  @Get("question-types") @RequirePermissions("question.read") questionTypes() {
    return this.service.questionTypes();
  }
  @Get("difficulty-levels") @RequirePermissions("question.read") difficultyLevels() {
    return this.service.difficultyLevels();
  }
  @Get("cognitive-levels") @RequirePermissions("question.read") cognitiveLevels() {
    return this.service.cognitiveLevels();
  }
  @Get("source-types") @RequirePermissions("question.read") sourceTypes() {
    return this.service.sourceTypes();
  }
  @Get("tags") @RequirePermissions("question.read") tags(@Query() q: ListTagsDto) {
    return this.service.tags(q);
  }
  @Post("tags") @RequirePermissions("question.configure") create(@Body() d: CreateTagDto, @Req() r: AuthenticatedRequest) {
    return this.service.createTag(d, r.principal!, r.id ?? "unknown");
  }
  @Patch("tags/:id") @RequirePermissions("question.configure") update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() d: UpdateTagDto,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.service.updateTag(id, d, r.principal!, r.id ?? "unknown");
  }
  @Delete("tags/:id") @RequirePermissions("question.configure") deactivate(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.service.deactivateTag(id, r.principal!, r.id ?? "unknown");
  }
}
