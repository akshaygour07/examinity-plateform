import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { Auth0Guard, type AuthenticatedRequest } from "../../auth/auth0.guard";
import { Req } from "@nestjs/common";
import { CreateVersionDto } from "./dto/questions.dto";
import { VersionsService } from "./versions.service";

@ApiTags("Module 4 Question Bank: versions")
@ApiBearerAuth()
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("question-bank/questions/:questionId/versions")
export class VersionsController {
  constructor(private readonly service: VersionsService) {}
  @Get() @RequirePermissions("question.read") list(@Param("questionId", ParseUUIDPipe) questionId: string) {
    return this.service.list(questionId);
  }
  @Post() @RequirePermissions("question.update") create(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Body() dto: CreateVersionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.create(questionId, dto, request.principal!);
  }
  @Get(":versionId") @RequirePermissions("question.read") get(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("versionId", ParseUUIDPipe) versionId: string,
  ) {
    return this.service.get(questionId, versionId);
  }
  @Get(":versionId/authoring") @RequirePermissions("question.answer.read") authoring(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("versionId", ParseUUIDPipe) versionId: string,
  ) {
    return this.service.authoring(questionId, versionId);
  }
  @Get(":versionId/diff") @RequirePermissions("question.read") diff(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("versionId", ParseUUIDPipe) versionId: string,
    @Query("againstVersionId") againstVersionId?: string,
  ) {
    return this.service.diff(questionId, versionId, againstVersionId);
  }
  @Post(":versionId/validate") @RequirePermissions("question.update") validate(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("versionId", ParseUUIDPipe) versionId: string,
  ) {
    return this.service.validate(questionId, versionId);
  }
}
