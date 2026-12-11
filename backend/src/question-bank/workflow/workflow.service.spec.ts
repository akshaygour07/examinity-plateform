/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic Prisma delegate mocks use intentionally loose call signatures. */
import assert from "node:assert/strict";
import { ConflictException, UnprocessableEntityException } from "@nestjs/common";
import { describe, jest, test } from "@jest/globals";
import { QuestionWorkflowService } from "./workflow.service";

const actor = {
  id: "author-1",
  subject: "auth0|author-1",
  claims: { sub: "auth0|author-1" },
  status: "ACTIVE",
  roles: [],
  permissions: [],
};
const mock = <T extends object>(value: T) => value as never;

describe("QuestionWorkflowService", () => {
  test("requires language and classification content before starting review", async () => {
    const startWorkflow = jest.fn<(...args: any[]) => Promise<any>>();
    const service = new QuestionWorkflowService(
      mock({
        questionBankVersion: {
          findFirst: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue({
            id: "version-1",
            defaultLanguage: "en-IN",
            questionType: "DESCRIPTIVE",
            languages: [],
            classifications: [],
          }),
        },
      }),
      mock({}),
      mock({ startWorkflow }),
    );

    await assert.rejects(
      () => service.submit("question-1", { version_id: "version-1" }, actor as never, "request-1"),
      UnprocessableEntityException,
    );
    assert.equal(startWorkflow.mock.calls.length, 0);
  });

  test("prevents the question author from approving their own submission", async () => {
    const transaction = jest.fn<(...args: any[]) => Promise<any>>();
    const service = new QuestionWorkflowService(
      mock({
        $transaction: transaction,
        questionBankVersion: {
          findFirst: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue({ id: "version-1", createdBy: actor.id }),
        },
      }),
      mock({}),
      mock({}),
    );

    await assert.rejects(() => service.approve("question-1", { version_id: "version-1" }, actor as never, "request-1"), ConflictException);
    assert.equal(transaction.mock.calls.length, 0);
  });
});
