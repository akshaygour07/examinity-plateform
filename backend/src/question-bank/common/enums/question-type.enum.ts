export const QUESTION_TYPES = [
  "MCQ_SINGLE",
  "MCQ_MULTIPLE",
  "TRUE_FALSE",
  "FILL_BLANK",
  "NUMERICAL",
  "MATCHING",
  "ASSERTION_REASON",
  "PASSAGE_BASED",
  "DESCRIPTIVE",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
