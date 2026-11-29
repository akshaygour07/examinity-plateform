import { IsBoolean, IsOptional, IsString, IsUrl, Length } from "class-validator";
export class SeoDto {
  @IsOptional() @IsString() @Length(0, 70) metaTitle?: string;
  @IsOptional() @IsString() @Length(0, 170) metaDescription?: string;
  @IsOptional() @IsUrl() canonicalUrl?: string;
  @IsOptional() @IsBoolean() robotsIndex?: boolean;
  @IsOptional() @IsBoolean() robotsFollow?: boolean;
}
