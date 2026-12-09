import assert from "node:assert/strict";
import { UnprocessableEntityException } from "@nestjs/common";
import { editorPlainText, sanitizeEditorDocument } from "./editor-document";

const document = (content: unknown[]) => ({ schemaVersion: 1, type: "doc", content });

describe("Module 3 editor document security boundary", () => {
  test("keeps only the supported structured document shape and extracts text nodes", () => {
    const safe = sanitizeEditorDocument(
      document([{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "A title", marks: [{ type: "bold" }] }] }]),
    );
    assert.equal(editorPlainText(safe), "A title");
    assert.deepEqual(safe, {
      schemaVersion: 1,
      type: "doc",
      content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "A title", marks: [{ type: "bold" }] }] }],
    });
  });

  test("rejects unsupported embedded HTML or script node types", () => {
    assert.throws(
      () => sanitizeEditorDocument(document([{ type: "iframe", attrs: { src: "https://example.com" } }])),
      UnprocessableEntityException,
    );
    assert.throws(() => sanitizeEditorDocument(document([{ type: "script", text: "alert(1)" }])), UnprocessableEntityException);
  });

  test("rejects event handler attributes and unsafe link schemes", () => {
    assert.throws(
      () => sanitizeEditorDocument(document([{ type: "paragraph", attrs: { onClick: "run()" } }])),
      UnprocessableEntityException,
    );
    assert.throws(
      () =>
        sanitizeEditorDocument(
          document([{ type: "text", text: "bad", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }]),
        ),
      UnprocessableEntityException,
    );
  });

  test("permits approved embeds and media references while hardening external links", () => {
    const safe = sanitizeEditorDocument(
      document([
        { type: "video", attrs: { provider: "youtube", url: "https://www.youtube.com/watch?v=abc" } },
        { type: "image", attrs: { mediaId: "47d1c884-1229-4a31-8622-e02c9b87af5b", alt: "Diagram" } },
        { type: "text", text: "external", marks: [{ type: "link", attrs: { href: "https://example.com", target: "_blank" } }] },
      ]),
    );
    assert.equal((safe.content[2] as { marks: Array<{ attrs: { rel: string } }> }).marks[0].attrs.rel, "noopener noreferrer");
    assert.throws(
      () => sanitizeEditorDocument(document([{ type: "video", attrs: { provider: "other", url: "https://evil.example/embed/1" } }])),
      UnprocessableEntityException,
    );
  });
});
