import { IsIn, IsOptional, IsString, IsUUID } from "class-validator";

export class CreateTranslationDto {
  @IsString() locale!: string;
  @IsOptional() @IsUUID() sourceRevisionId?: string;
  @IsOptional() @IsUUID() currentRevisionId?: string;
}

export class UpdateTranslationDto {
  @IsOptional() @IsUUID() sourceRevisionId?: string;
  @IsOptional() @IsUUID() currentRevisionId?: string;
  @IsOptional() @IsIn(["NOT_STARTED", "IN_PROGRESS", "IN_REVIEW", "COMPLETE", "OUTDATED"]) translationStatus?: string;
}
