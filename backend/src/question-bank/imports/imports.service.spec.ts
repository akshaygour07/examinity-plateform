/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma transaction mocks use intentionally loose delegate signatures. */
import assert from "node:assert/strict";
import { describe, jest, test } from "@jest/globals";
import { QuestionImportsService } from "./imports.service";

const actor = {
  id: "author-1",
  subject: "auth0|author-1",
  claims: { sub: "auth0|author-1" },
  status: "ACTIVE",
  roles: [],
  permissions: [],
};
const mock = <T extends object>(value: T) => value as never;

async function validateRow(rawData: Record<string, unknown>) {
  const rowUpdate = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(undefined);
  const jobUpdate = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(undefined);
  const findJob = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue({ id: "job-1", status: "UPLOADED" });
  const findRows = jest
    .fn<(...args: any[]) => Promise<any>>()
    .mockResolvedValueOnce([{ id: "row-1", rawData, rowNumber: 1 }])
    .mockResolvedValueOnce([]);
  const validateClassifications = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(undefined);
  const requireAvailable = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(undefined);
  const prisma = {
    questionBankImportJob: { findUnique: findJob },
    questionBankImportStagingRecord: { findMany: findRows },
    $transaction: async (callback: (tx: any) => Promise<unknown>) =>
      callback({ questionBankImportStagingRecord: { update: rowUpdate }, questionBankImportJob: { update: jobUpdate } }),
  };
  const service = new QuestionImportsService(
    mock(prisma),
    mock({ record: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(undefined) }),
    mock({ requireAvailable }),
    mock({ validateClassifications }),
  );
  await service.validate("job-1", actor as never, "request-1");
  return { rowUpdate, jobUpdate, validateClassifications };
}

describe("QuestionImportsService validation", () => {
  test("rejects import rows that omit question content and M2 classifications", async () => {
    const { rowUpdate, jobUpdate, validateClassifications } = await validateRow({
      question_type: "MCQ_SINGLE",
      primary_language: "en-IN",
      difficulty: "EASY",
      source_type: "ORIGINAL",
    });

    assert.equal(rowUpdate.mock.calls[0][0].data.validationStatus, "INVALID");
    assert.equal(jobUpdate.mock.calls[0][0].data.status, "VALIDATION_FAILED");
    assert.equal(validateClassifications.mock.calls.length, 0);
  });

  test("rejects a multiple-correct row with fewer than two correct answers", async () => {
    const { rowUpdate, jobUpdate, validateClassifications } = await validateRow({
      question_type: "MCQ_MULTIPLE",
      primary_language: "en-IN",
      difficulty: "EASY",
      source_type: "ORIGINAL",
      languages: [
        {
          language_code: "en-IN",
          stem: { text: "Select all that apply" },
          options: [{ key: "A" }, { key: "B" }],
          answer: { correctOptionKeys: ["A"] },
        },
      ],
      classifications: [{ exam_id: "exam-1", subject_id: "subject-1", topic_id: "topic-1" }],
    });

    assert.equal(rowUpdate.mock.calls[0][0].data.validationStatus, "INVALID");
    assert.equal(jobUpdate.mock.calls[0][0].data.status, "VALIDATION_FAILED");
    assert.equal(validateClassifications.mock.calls.length, 0);
  });
});
