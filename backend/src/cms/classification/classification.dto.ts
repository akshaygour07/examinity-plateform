import { ArrayMaxSize, IsArray, IsBoolean, IsUUID, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

export class CategoryAssignmentDto {
  @IsUUID() categoryId!: string;
  @IsBoolean() isPrimary!: boolean;
}
export class ReplaceCategoriesDto {
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => CategoryAssignmentDto) items!: CategoryAssignmentDto[];
}
export class ReplaceTagsDto {
  @IsArray() @ArrayMaxSize(50) @IsUUID("4", { each: true }) tagIds!: string[];
}
