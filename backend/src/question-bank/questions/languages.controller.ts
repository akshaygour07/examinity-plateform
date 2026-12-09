import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { Auth0Guard } from "../../auth/auth0.guard";
import { LanguagePayloadDto, UpdateLanguageDto } from "./dto/questions.dto";
import { LanguagesService } from "./languages.service";

@ApiTags("Module 4 Question Bank: languages")
@ApiBearerAuth()
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("question-bank/questions/:questionId/languages")
export class LanguagesController {
  constructor(private readonly service: LanguagesService) {}
  @Get() @RequirePermissions("question.read") list(@Param("questionId", ParseUUIDPipe) questionId: string) {
    return this.service.list(questionId);
  }
  @Post() @RequirePermissions("question.update") add(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Body() payload: LanguagePayloadDto,
  ) {
    return this.service.add(questionId, payload);
  }
  @Patch(":languageId") @RequirePermissions("question.update") update(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("languageId", ParseUUIDPipe) languageId: string,
    @Body() payload: UpdateLanguageDto,
  ) {
    return this.service.update(questionId, languageId, payload);
  }
  @Delete(":languageId") @RequirePermissions("question.update") remove(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("languageId", ParseUUIDPipe) languageId: string,
  ) {
    return this.service.remove(questionId, languageId);
  }
  @Post(":languageId/validate") @RequirePermissions("question.update") validate(
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @Param("languageId", ParseUUIDPipe) languageId: string,
  ) {
    return this.service.validate(questionId, languageId);
  }
}
