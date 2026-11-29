import { IsIn, IsOptional, IsString, IsUUID, Length, Min, IsInt } from "class-validator";
import { Type } from "class-transformer";
export class AttachMediaDto {
  @IsUUID() mediaId!: string;
  @IsIn(["COVER", "INLINE", "ATTACHMENT", "THUMBNAIL"]) usageType!: string;
  @IsOptional() @IsString() @Length(0, 300) altText?: string;
  @IsOptional() @IsString() @Length(0, 500) caption?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) displayOrder?: number;
}
export class UpdateContentMediaDto {
  @IsOptional() @IsIn(["COVER", "INLINE", "ATTACHMENT", "THUMBNAIL"]) usageType?: string;
  @IsOptional() @IsString() @Length(0, 300) altText?: string;
  @IsOptional() @IsString() @Length(0, 500) caption?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) displayOrder?: number;
}
