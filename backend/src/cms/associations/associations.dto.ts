import { IsArray, IsBoolean, IsIn, IsOptional, IsUUID } from "class-validator";
export class ExamAssociationDto {
  @IsUUID() examId!: string;
  @IsOptional() @IsUUID() examCycleId?: string;
  @IsOptional() @IsUUID() stageId?: string;
  @IsOptional() @IsUUID() paperId?: string;
  @IsOptional() @IsUUID() topicId?: string;
  @IsIn(["EXAM", "CYCLE", "STAGE", "PAPER", "TOPIC"]) associationType!: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}
export class ReplaceAssociationsDto {
  @IsArray() items!: ExamAssociationDto[];
}
