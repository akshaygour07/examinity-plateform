import assert from "node:assert/strict";
import { jest } from "@jest/globals";
import { NotFoundException } from "@nestjs/common";
import { PublicContentService } from "./public-content.service";

describe("Module 3 public content service", () => {
  test("resolves content IDs only through the active published revision and returns a public DTO", async () => {
    const p = {
      cmsContentItem: { findFirst: jest.fn().mockResolvedValue({ publishedRevisionId: "current-revision" } as never) },
      cmsContentRevision: {
        findFirst: jest.fn().mockResolvedValue({
          id: "current-revision",
          slug: "current",
          title: "Current",
          summary: null,
          body: { schemaVersion: 1, type: "doc", content: [{ type: "text", text: "public" }] },
          locale: "en",
          publishedAt: new Date("2026-01-01T00:00:00Z"),
          createdByUserId: "private-user-id",
          contentItem: { id: "item-id", contentType: { code: "ARTICLE" }, categories: [], tags: [] },
          sources: [],
        } as never),
      },
      cmsContentSeo: { findUnique: jest.fn().mockResolvedValue(null as never) },
      cmsContentMedia: { findMany: jest.fn().mockResolvedValue([] as never) },
      cmsContentExamAssociation: { findMany: jest.fn().mockResolvedValue([] as never) },
    };
    const result = await new PublicContentService(p as never).id("item-id");
    expect(p.cmsContentItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "item-id", deletedAt: null, archivedAt: null, publishedRevisionId: { not: null } } }),
    );
    expect(result.data).toMatchObject({ id: "item-id", slug: "current", title: "Current", content_type: "ARTICLE" });
    assert.equal("createdByUserId" in result.data, false);
  });

  test("does not serve content after its item loses the active publication pointer", async () => {
    const p = { cmsContentItem: { findFirst: jest.fn().mockResolvedValue(null as never) }, cmsContentRevision: { findFirst: jest.fn() } };
    await expect(new PublicContentService(p as never).id("item-id")).rejects.toBeInstanceOf(NotFoundException);
    expect(p.cmsContentRevision.findFirst).not.toHaveBeenCalled();
  });
});
