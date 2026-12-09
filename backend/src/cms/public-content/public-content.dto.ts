import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from "class-validator";
export class PublicContentQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() locale?: string;
  @IsOptional() @IsString() contentType?: string;
  @IsOptional() @IsUUID() category?: string;
  @IsOptional() @IsUUID() tag?: string;
  @IsOptional() @IsUUID() examId?: string;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsIn(["publishedAt", "title"]) sort: "publishedAt" | "title" = "publishedAt";
}
