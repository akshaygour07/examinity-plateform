import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsString, IsUUID, ValidateNested } from "class-validator";

export class PublishedReferenceDto {
  @IsUUID() question_id!: string;
  @IsUUID() version_id!: string;
}

export class BulkResolvePublishedDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PublishedReferenceDto)
  references!: PublishedReferenceDto[];
}

export class RegisterQuestionUsageDto extends PublishedReferenceDto {
  @IsString() @IsIn(["PRACTICE", "PYQ", "MOCK", "READY", "TEST_SERIES", "ASSESSMENT"]) consumer_module!: string;
  @IsString() consumer_object_id!: string;
  @IsString() consumer_object_type!: string;
}
