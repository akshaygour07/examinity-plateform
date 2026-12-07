import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, IsUUID, Length, ValidateNested } from "class-validator";

export class ImportRowDto {
  @Type(() => Object) raw_data!: Record<string, unknown>;
}
export class CreateImportDto {
  @IsUUID() file_media_id!: string;
  @IsString() @Length(1, 255) file_name!: string;
  @IsIn(["CSV", "XLSX", "JSON"]) import_format!: "CSV" | "XLSX" | "JSON";
  @IsString() @Length(1, 150) idempotency_key!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(10000) @ValidateNested({ each: true }) @Type(() => ImportRowDto) rows?: ImportRowDto[];
}
