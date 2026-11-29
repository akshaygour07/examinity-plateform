import { IsBoolean, IsDateString, IsOptional, IsUrl, IsString, Length } from "class-validator";
export class SourceDto {
  @IsString() @Length(1, 255) sourceName!: string;
  @IsOptional() @IsUrl({ require_tld: false }) sourceUrl?: string;
  @IsOptional() @IsDateString() sourceDate?: string;
  @IsOptional() @IsDateString() accessedAt?: string;
  @IsOptional() @IsString() @Length(0, 5000) referenceNotes?: string;
  @IsOptional() @IsBoolean() isInternal?: boolean;
}
