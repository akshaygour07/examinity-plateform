import assert from "node:assert/strict";
import { jest } from "@jest/globals";
import { ConflictException, UnprocessableEntityException } from "@nestjs/common";
import { ContentService } from "./content.service";

function serviceWith(prisma: Record<string, unknown>) {
  return new ContentService(prisma as never);
}

describe("Module 3 content service", () => {
  test("rejects malformed documents before making database calls", async () => {
    const prisma = { cmsContentType: { findFirst: jest.fn() } };
    await assert.rejects(
      serviceWith(prisma).create({ id: "actor" } as never, { body: { type: "doc", content: [] } } as never),
      UnprocessableEntityException,
    );
    expect(prisma.cmsContentType.findFirst).not.toHaveBeenCalled();
  });

  test("creates a draft from a normalized document and text-node content", async () => {
    const createItem = jest.fn().mockResolvedValue({ id: "content-id" } as never);
    const createRevision = jest.fn().mockResolvedValue({ id: "revision-id" } as never);
    const updateItem = jest.fn();
    const prisma = {
      cmsContentType: { findFirst: jest.fn().mockResolvedValue({ id: "type-id" } as never) },
      $transaction: jest.fn(async (callback: (tx: unknown) => unknown) =>
        callback({ cmsContentItem: { create: createItem, update: updateItem }, cmsContentRevision: { create: createRevision } }),
      ),
    };
    const result = await serviceWith(prisma).create(
      { id: "actor-id" } as never,
      {
        contentTypeId: "type-id",
        contentKey: "example",
        title: "Example",
        slug: "example",
        body: { schemaVersion: 1, type: "doc", content: [{ type: "text", text: "safe" }] },
      } as never,
    );
    expect(createRevision).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          body: { schemaVersion: 1, type: "doc", content: [{ type: "text", text: "safe" }] },
          plainText: "safe",
        }),
      }),
    );
    expect(result).toEqual({
      data: { contentId: "content-id", revisionId: "revision-id", revisionNumber: 1, status: "DRAFT", version: 1 },
    });
  });

  test("refuses writes to published revisions and detects stale optimistic versions", async () => {
    const revision = { id: "revision-id", status: "PUBLISHED", version: 2 };
    const findItem = jest.fn().mockResolvedValue({ revisions: [revision] } as never);
    const updateMany = jest.fn();
    const prisma = { cmsContentItem: { findFirst: findItem }, cmsContentRevision: { updateMany } };
    await assert.rejects(
      serviceWith(prisma).update("content-id", { revisionId: "revision-id", expectedVersion: 2, title: "Change" } as never),
      ConflictException,
    );
    expect(updateMany).not.toHaveBeenCalled();

    revision.status = "DRAFT";
    prisma.cmsContentRevision.updateMany = jest.fn().mockResolvedValue({ count: 0 } as never);
    await assert.rejects(
      serviceWith(prisma).update("content-id", { revisionId: "revision-id", expectedVersion: 1, title: "Stale" } as never),
      ConflictException,
    );
  });
});
