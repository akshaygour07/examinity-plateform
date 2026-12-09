export const QUESTION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "CHANGES_REQUESTED",
  "REJECTED",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "RETIRED",
] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];
