import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Min } from "class-validator";
export class CategoryDto {
  @IsString() @Length(1, 120) name!: string;
  @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug!: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(0) displayOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
