import { IsBoolean, IsInt, IsObject, IsOptional, IsString, Length, Matches, Min } from "class-validator";
export class ContentTypeDto {
  @IsString() @Matches(/^[A-Z][A-Z0-9_]{1,49}$/) code!: string;
  @IsString() @Length(1, 120) name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsObject() schemaConfig?: Record<string, unknown>;
  @IsOptional() @IsBoolean() requiresReview?: boolean;
  @IsOptional() @IsBoolean() requiresVerification?: boolean;
  @IsOptional() @IsBoolean() requiresApproval?: boolean;
  @IsOptional() @IsBoolean() requiresCategory?: boolean;
  @IsOptional() @IsBoolean() requiresExamAssociation?: boolean;
  @IsOptional() @IsBoolean() requiresSource?: boolean;
  @IsOptional() @IsInt() @Min(0) displayOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class UpdateContentTypeDto extends ContentTypeDto {
  @IsOptional() declare code: string;
  @IsOptional() declare name: string;
}
