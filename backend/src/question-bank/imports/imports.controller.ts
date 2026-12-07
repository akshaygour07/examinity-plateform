import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { Auth0Guard, type AuthenticatedRequest } from "../../auth/auth0.guard";
import { CreateImportDto } from "./dto/imports.dto";
import { QuestionImportsService } from "./imports.service";
@ApiTags("Module 4 Question Bank: imports")
@ApiBearerAuth()
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("question-bank/imports")
export class QuestionImportsController {
  constructor(private readonly service: QuestionImportsService) {}
  @Get("templates") @RequirePermissions("question.import") templates() {
    return this.service.templates();
  }
  @Post() @RequirePermissions("question.import") create(@Body() d: CreateImportDto, @Req() r: AuthenticatedRequest) {
    return this.service.create(d, r.principal!, r.id ?? "unknown");
  }
  @Get() @RequirePermissions("question.import") list() {
    return this.service.list();
  }
  @Get(":jobId") @RequirePermissions("question.import") get(@Param("jobId", ParseUUIDPipe) id: string) {
    return this.service.get(id);
  }
  @Post(":jobId/validate") @RequirePermissions("question.import") validate(
    @Param("jobId", ParseUUIDPipe) id: string,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.service.validate(id, r.principal!, r.id ?? "unknown");
  }
  @Get(":jobId/errors") @RequirePermissions("question.import") errors(@Param("jobId", ParseUUIDPipe) id: string) {
    return this.service.errors(id);
  }
  @Get(":jobId/preview") @RequirePermissions("question.import") preview(@Param("jobId", ParseUUIDPipe) id: string) {
    return this.service.preview(id);
  }
  @Post(":jobId/confirm") @RequirePermissions("question.import") confirm(
    @Param("jobId", ParseUUIDPipe) id: string,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.service.confirm(id, r.principal!, r.id ?? "unknown");
  }
  @Post(":jobId/retry") @RequirePermissions("question.import") retry(
    @Param("jobId", ParseUUIDPipe) id: string,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.service.retry(id, r.principal!, r.id ?? "unknown");
  }
}
