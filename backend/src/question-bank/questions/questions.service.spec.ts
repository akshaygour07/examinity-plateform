import assert from "node:assert/strict";
import { UnprocessableEntityException } from "@nestjs/common";
import { describe, test } from "@jest/globals";
import { QuestionsService } from "./questions.service";

const actor = {
  id: "author-1",
  subject: "auth0|author-1",
  claims: { sub: "auth0|author-1" },
  status: "ACTIVE",
  roles: [],
  permissions: [],
};

function service() {
  return new QuestionsService({} as never, {} as never, {} as never, {} as never);
}

function dto(answer: Record<string, unknown>, type = "MCQ_MULTIPLE") {
  return {
    question_type: type,
    primary_language: "en-IN",
    difficulty: "MEDIUM",
    source_type: "ORIGINAL",
    languages: [
      {
        language_code: "en-IN",
        stem: { text: "Choose the correct answers" },
        options: [
          { key: "A", text: "First" },
          { key: "B", text: "Second" },
          { key: "C", text: "Third" },
        ],
        answer,
      },
    ],
    classifications: [{ exam_id: "exam-1", subject_id: "subject-1", topic_id: "topic-1", is_primary: true }],
  };
}

describe("QuestionsService answer validation", () => {
  test("requires at least two correct options for multiple-correct questions", async () => {
    await assert.rejects(
      () => service().create(dto({ correctOptionKeys: ["A"] }) as never, actor as never, "request-1"),
      (error: unknown) => error instanceof UnprocessableEntityException && error.message.includes("At least two correct options"),
    );
  });

  test("rejects a correct option key repeated in the answer", async () => {
    await assert.rejects(
      () => service().create(dto({ correctOptionKeys: ["A", "A"] }) as never, actor as never, "request-1"),
      (error: unknown) => error instanceof UnprocessableEntityException && error.message.includes("Correct option keys must be unique"),
    );
  });

  test("rejects correct answers that do not reference an available option", async () => {
    await assert.rejects(
      () => service().create(dto({ correctOptionKeys: ["A", "missing"] }) as never, actor as never, "request-1"),
      (error: unknown) => error instanceof UnprocessableEntityException && error.message.includes("reference existing options"),
    );
  });

  test("requires exactly one correct option for a single-correct question", async () => {
    await assert.rejects(
      () => service().create(dto({ correctOptionKeys: ["A", "B"] }, "MCQ_SINGLE") as never, actor as never, "request-1"),
      (error: unknown) => error instanceof UnprocessableEntityException && error.message.includes("Exactly one correct option"),
    );
  });
});
