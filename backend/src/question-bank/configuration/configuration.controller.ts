import { Body, Controller, Get, Patch, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { Auth0Guard, type AuthenticatedRequest } from "../../auth/auth0.guard";
import { UpdateQuestionBankConfigurationDto } from "./configuration.dto";
import { QuestionBankConfigurationService } from "./configuration.service";
@ApiTags("Module 4 Question Bank: configuration")
@ApiBearerAuth()
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("question-bank/configuration")
export class QuestionBankConfigurationController {
  constructor(private readonly service: QuestionBankConfigurationService) {}
  @Get() @RequirePermissions("question.read") list() {
    return this.service.list();
  }
  @Patch() @RequirePermissions("question.configure") update(
    @Body() dto: UpdateQuestionBankConfigurationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.update(dto, request.principal!);
  }
}
