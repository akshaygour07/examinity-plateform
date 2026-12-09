import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { QuestionConsumersController } from "./consumers.controller";
import { QuestionConsumersService } from "./consumers.service";

@Module({
  imports: [AuditModule],
  controllers: [QuestionConsumersController],
  providers: [QuestionConsumersService],
  exports: [QuestionConsumersService],
})
export class QuestionConsumersModule {}
