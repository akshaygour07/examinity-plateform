import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, Length } from "class-validator";

export class AssignReviewerDto {
  @IsUUID() version_id!: string;
  @IsUUID() reviewer_user_id!: string;
  @IsOptional() @IsString() @Length(0, 5000) comments?: string;
}

export class ClaimReviewDto {
  @IsUUID() version_id!: string;
}

export class ReviewDecisionDto {
  @IsUUID() version_id!: string;
  @IsIn(["APPROVE_REVIEW", "REQUEST_CHANGES", "REJECT"]) decision!: "APPROVE_REVIEW" | "REQUEST_CHANGES" | "REJECT";
  @IsOptional() @IsString() @Length(0, 5000) comments?: string;
}

export class ReviewActionDto {
  @IsUUID() version_id!: string;
  @IsString() @IsNotEmpty() @Length(1, 5000) comments!: string;
}

export class ReviewHistoryQueryDto {
  @IsOptional() @IsUUID() version_id?: string;
}
