import { UnprocessableEntityException } from "@nestjs/common";

export type EditorDocument = Record<string, unknown> & { schemaVersion: 1; type: "doc"; content: unknown[] };

const nodeTypes = new Set([
  "doc",
  "paragraph",
  "heading",
  "text",
  "bold",
  "italic",
  "strike",
  "underline",
  "code",
  "code_block",
  "blockquote",
  "bullet_list",
  "ordered_list",
  "bulletList",
  "orderedList",
  "list_item",
  "listItem",
  "table",
  "table_row",
  "tableRow",
  "table_cell",
  "tableCell",
  "table_header",
  "tableHeader",
  "callout",
  "section",
  "reusable_block",
  "reusableBlock",
  "image",
  "video",
  "video_embed",
  "horizontal_rule",
  "hard_break",
]);
const safeMarkTypes = new Set(["bold", "italic", "strike", "underline", "code", "link"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const safeAttributes: Record<string, Set<string>> = {
  heading: new Set(["level"]),
  link: new Set(["href", "target", "rel"]),
  image: new Set(["mediaId", "alt", "caption"]),
  video: new Set(["provider", "url", "title"]),
  video_embed: new Set(["provider", "url", "title"]),
  callout: new Set(["kind"]),
  section: new Set(["id", "title"]),
  reusable_block: new Set(["blockId"]),
  reusableBlock: new Set(["blockId"]),
  code_block: new Set(["language"]),
  ordered_list: new Set(["start"]),
  orderedList: new Set(["start"]),
};

function invalid(message: string): never {
  throw new UnprocessableEntityException({ code: "invalid_editor_document", message });
}

function safeUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.trim() !== value || value.length > 2048) return false;
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function approvedVideoUrl(provider: unknown, value: unknown): value is string {
  if (!safeUrl(value) || typeof provider !== "string" || !value.startsWith("https://")) return false;
  let host: string;
  try {
    host = new URL(value).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (provider === "youtube") return ["youtube.com", "www.youtube.com", "youtu.be", "www.youtube-nocookie.com"].includes(host);
  if (provider === "vimeo") return ["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host);
  return false;
}

function cleanAttributes(type: string, value: unknown): Record<string, unknown> | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid(`${type}.attrs must be an object.`);
  const attrs = value as Record<string, unknown>;
  const allowed = safeAttributes[type] ?? new Set<string>();
  if (Object.keys(attrs).some((key) => !allowed.has(key) || /^on/i.test(key))) invalid(`${type} contains unsupported attributes.`);
  if (type === "heading" && (!Number.isInteger(attrs.level) || Number(attrs.level) < 1 || Number(attrs.level) > 6))
    invalid("heading level must be between 1 and 6.");
  if (type === "link" && (!safeUrl(attrs.href) || (attrs.target !== undefined && !["_blank", "_self"].includes(String(attrs.target)))))
    invalid("link URLs must use HTTP(S) or a safe site-relative path.");
  if (type === "image" && (typeof attrs.mediaId !== "string" || !uuid.test(attrs.mediaId)))
    invalid("images must reference an approved media UUID.");
  if ((type === "video" || type === "video_embed") && !approvedVideoUrl(attrs.provider, attrs.url))
    invalid("video embeds must use an approved HTTPS YouTube or Vimeo URL.");
  if (type === "callout" && attrs.kind !== undefined && !["info", "tip", "warning", "important"].includes(String(attrs.kind)))
    invalid("callout kind is not supported.");
  if (type === "reusable_block" || type === "reusableBlock")
    if (typeof attrs.blockId !== "string" || !uuid.test(attrs.blockId)) invalid("reusable blocks must reference an approved block UUID.");
  for (const [key, item] of Object.entries(attrs)) {
    if (typeof item === "string" && /(?:javascript|data|vbscript):/i.test(item)) invalid(`${type}.${key} contains an unsafe URL scheme.`);
  }
  const result = { ...attrs };
  if ((type === "video" || type === "video_embed") && result.url) result.url = new URL(String(result.url)).toString();
  if (type === "link" && result.target === "_blank") result.rel = "noopener noreferrer";
  return result;
}

function cleanMark(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid("text marks must be objects.");
  const mark = value as Record<string, unknown>;
  if (typeof mark.type !== "string" || !safeMarkTypes.has(mark.type)) invalid("text contains an unsupported formatting mark.");
  const attrs = cleanAttributes(mark.type, mark.attrs);
  return { type: mark.type, ...(attrs ? { attrs } : {}) };
}

function cleanNode(value: unknown, depth: number, count: { value: number }): Record<string, unknown> {
  if (depth > 32 || ++count.value > 10_000) invalid("editor document exceeds the supported structure limits.");
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid("editor content nodes must be objects.");
  const node = value as Record<string, unknown>;
  const type = node.type;
  if (typeof type !== "string" || !nodeTypes.has(type)) invalid("editor document contains an unsupported node type.");
  if (Object.keys(node).some((key) => !["type", "text", "content", "attrs", "marks"].includes(key) || /^on/i.test(key)))
    invalid("editor nodes contain unsupported fields.");
  if (type === "text" && typeof node.text !== "string") invalid("text nodes require a string value.");
  if (type !== "text" && node.text !== undefined) invalid("only text nodes may contain text.");
  const content = node.content;
  if (content !== undefined && !Array.isArray(content)) invalid("node content must be an array.");
  if (["text", "hard_break", "horizontal_rule", "image", "video", "video_embed"].includes(type) && content !== undefined)
    invalid(`${type} nodes cannot contain child nodes.`);
  if (type === "text" && node.marks !== undefined && !Array.isArray(node.marks)) invalid("text marks must be an array.");
  const attrs = cleanAttributes(type, node.attrs);
  return {
    type,
    ...(node.text !== undefined ? { text: node.text } : {}),
    ...(attrs ? { attrs } : {}),
    ...(Array.isArray(content) ? { content: content.map((child) => cleanNode(child, depth + 1, count)) } : {}),
    ...(Array.isArray(node.marks) ? { marks: node.marks.map(cleanMark) } : {}),
  };
}

export function sanitizeEditorDocument(value: unknown): EditorDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid("body must be an editor document object.");
  const body = value as Record<string, unknown>;
  if (body.schemaVersion !== 1 || body.type !== "doc" || !Array.isArray(body.content)) invalid("body must be a schemaVersion 1 document.");
  if (Object.keys(body).some((key) => !["schemaVersion", "type", "content"].includes(key)))
    invalid("document contains unsupported fields.");
  const count = { value: 0 };
  return { schemaVersion: 1, type: "doc", content: body.content.map((node) => cleanNode(node, 0, count)) };
}

export function editorPlainText(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const node = value as Record<string, unknown>;
  if (node.type === "text" && typeof node.text === "string") return node.text;
  return Array.isArray(node.content) ? node.content.map(editorPlainText).filter(Boolean).join(" ") : "";
}
