import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { DIFFICULTY_LEVELS } from "../../common/enums/difficulty-level.enum";
import { QUESTION_TYPES } from "../../common/enums/question-type.enum";

const sourceTypes = [
  "ORIGINAL",
  "PREVIOUS_YEAR_PAPER",
  "REFERENCE_BOOK",
  "OFFICIAL_EXAM",
  "FACULTY_CREATED",
  "INSTITUTION_CREATED",
  "OTHER",
] as const;

export class ClassificationDto {
  @IsUUID() exam_id!: string;
  @IsOptional() @IsUUID() exam_cycle_id?: string;
  @IsUUID() subject_id!: string;
  @IsUUID() topic_id!: string;
  @IsOptional() @IsUUID() chapter_id?: string;
  @IsOptional() @IsBoolean() is_primary?: boolean;
}

export class LanguagePayloadDto {
  @Matches(/^[a-z]{2,3}-[A-Z]{2}$/) language_code!: string;
  @IsObject() stem!: Record<string, unknown>;
  @IsOptional() @IsArray() @ArrayMaxSize(20) options?: Record<string, unknown>[];
  @IsOptional() @IsObject() answer?: Record<string, unknown>;
  @IsOptional() @IsObject() explanation?: Record<string, unknown>;
  @IsOptional() @IsObject() solution?: Record<string, unknown>;
}

export class QuestionMediaReferenceDto {
  @IsUUID() media_asset_id!: string;
  @IsOptional() @IsString() @MaxLength(40) placement?: string;
  @IsOptional() @IsString() @MaxLength(2000) alternative_text?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) display_order?: number;
}

export class CreateQuestionDto {
  @IsIn(QUESTION_TYPES) question_type!: string;
  @Matches(/^[a-z]{2,3}-[A-Z]{2}$/) primary_language!: string;
  @IsIn(DIFFICULTY_LEVELS) difficulty!: string;
  @IsOptional() @IsString() @MaxLength(40) cognitive_level?: string;
  @IsIn(sourceTypes) source_type!: string;
  @IsOptional() @IsString() @MaxLength(5000) source_reference?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1800) @Max(3000) question_year?: number;
  @IsOptional() @Type(() => Number) @Min(0) @Max(100000) default_marks?: number;
  @IsOptional() @Type(() => Number) @Min(0) @Max(100000) default_negative_marks?: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => LanguagePayloadDto)
  languages!: LanguagePayloadDto[];
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ClassificationDto)
  classifications!: ClassificationDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsUUID("4", { each: true }) tag_ids?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => QuestionMediaReferenceDto)
  media_references?: QuestionMediaReferenceDto[];
}

export class UpdateQuestionDto extends CreateQuestionDto {
  @Type(() => Number) @IsInt() @Min(1) expected_row_version!: number;
}

export class CreateVersionDto {
  @IsOptional() @IsUUID() source_version_id?: string;
}

export class ListQuestionsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsString() @MaxLength(100) query?: string;
  @IsOptional() @IsIn(QUESTION_TYPES) question_type?: string;
  @IsOptional() @IsIn(DIFFICULTY_LEVELS) difficulty?: string;
  @IsOptional() @IsString() @MaxLength(30) status?: string;
  @IsOptional() @IsUUID() exam_id?: string;
  @IsOptional() @IsUUID() subject_id?: string;
  @IsOptional() @IsUUID() topic_id?: string;
  @IsOptional() @Matches(/^[a-z]{2,3}-[A-Z]{2}$/) language_code?: string;
}

export class UpdateLanguageDto {
  @IsOptional() @IsObject() stem?: Record<string, unknown>;
  @IsOptional() @IsArray() @ArrayMaxSize(20) options?: Record<string, unknown>[];
  @IsOptional() @IsObject() answer?: Record<string, unknown>;
  @IsOptional() @IsObject() explanation?: Record<string, unknown>;
  @IsOptional() @IsObject() solution?: Record<string, unknown>;
}
