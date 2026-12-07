import { Type } from "class-transformer";
import { IsBoolean, IsOptional, IsString, Length, Max, Min } from "class-validator";

export class ListTagsDto {
  @IsOptional() @Type(() => Number) @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsString() @Length(1, 150) query?: string;
  @IsOptional() @Type(() => Boolean) @IsBoolean() active?: boolean;
}
export class CreateTagDto {
  @IsString() @Length(1, 150) name!: string;
  @IsOptional() @IsString() @Length(0, 2000) description?: string;
}
export class UpdateTagDto {
  @IsOptional() @IsString() @Length(1, 150) name?: string;
  @IsOptional() @IsString() @Length(0, 2000) description?: string;
}
