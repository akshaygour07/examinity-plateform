import { IsIn, IsObject, IsOptional, IsString, MaxLength } from "class-validator";

export const QUESTION_BANK_CONFIGURATION_KEYS = [
  "qbm.languages",
  "qbm.option_limits",
  "qbm.marks_rules",
  "qbm.duplicate_detection",
  "qbm.import_limits",
  "qbm.publication_rules",
  "qbm.review_rules",
  "qbm.search_settings",
] as const;

export class UpdateQuestionBankConfigurationDto {
  @IsIn(QUESTION_BANK_CONFIGURATION_KEYS) key!: (typeof QUESTION_BANK_CONFIGURATION_KEYS)[number];
  @IsObject() value!: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}
