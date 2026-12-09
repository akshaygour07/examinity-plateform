import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../../auth/authorization";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { Auth0Guard } from "../../auth/auth0.guard";
import { QuestionAnalyticsService } from "./analytics.service";

@ApiTags("Module 4 Question Bank: analytics")
@ApiBearerAuth()
@UseGuards(Auth0Guard, AuthorizationGuard)
@RequirePermissions("question.read")
@Controller("question-bank/analytics")
export class QuestionAnalyticsController {
  constructor(private readonly service: QuestionAnalyticsService) {}

  @Get("dashboard") dashboard() {
    return this.service.dashboard();
  }
  @Get("overview") overview() {
    return this.service.overview();
  }
  @Get("by-exam") byExam() {
    return this.service.byExam();
  }
  @Get("by-subject") bySubject() {
    return this.service.bySubject();
  }
  @Get("by-topic") byTopic() {
    return this.service.byTopic();
  }
  @Get("by-type") byType() {
    return this.service.byType();
  }
  @Get("by-difficulty") byDifficulty() {
    return this.service.byDifficulty();
  }
  @Get("by-language") byLanguage() {
    return this.service.byLanguage();
  }
  @Get("lifecycle") lifecycle() {
    return this.service.lifecycle();
  }
}
