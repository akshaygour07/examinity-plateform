import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, Length } from "class-validator";

export class SubmitQuestionDto {
  @IsUUID() version_id!: string;
  @IsOptional() @IsString() @Length(0, 5000) comments?: string;
}

export class LifecycleReasonDto {
  @IsString() @IsNotEmpty() @Length(1, 5000) reason!: string;
}

export class ApprovalDto {
  @IsUUID() version_id!: string;
  @IsOptional() @IsString() @Length(0, 5000) comments?: string;
}

export class ReturnForChangesDto {
  @IsUUID() version_id!: string;
  @IsString() @IsNotEmpty() @Length(1, 5000) comments!: string;
}

export class PublishQuestionDto {
  @IsUUID() version_id!: string;
  @IsOptional() @IsString() @Length(0, 5000) comments?: string;
}

export class SchedulePublicationDto extends PublishQuestionDto {
  @IsDateString() publish_at!: string;
  @IsString() @Length(1, 100) timezone!: string;
}

export class CancelScheduleDto {
  @IsOptional() @IsString() @Length(0, 5000) comments?: string;
}

export class UnpublishDto {
  @IsString() @IsNotEmpty() @Length(1, 5000) reason!: string;
}
