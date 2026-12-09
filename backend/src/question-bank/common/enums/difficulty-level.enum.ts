export const DIFFICULTY_LEVELS = ["VERY_EASY", "EASY", "MODERATE", "HARD", "VERY_HARD"] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];
