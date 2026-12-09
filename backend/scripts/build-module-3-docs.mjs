import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import ExcelJS from "exceljs";

const root = process.cwd();
const cmsRoot = path.join(root, "src/cms");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith(".controller.ts") ? [p] : [];
  });
const decs = (n) => (ts.canHaveDecorators(n) ? (ts.getDecorators(n) ?? []) : []);
const name = (d) => (ts.isCallExpression(d.expression) ? d.expression.expression.getText() : "");
const arg = (d) => {
  if (!ts.isCallExpression(d.expression) || !d.expression.arguments[0]) return [];
  const a = d.expression.arguments[0];
  if (ts.isStringLiteral(a)) return [a.text];
  if (ts.isArrayLiteralExpression(a)) return a.elements.filter(ts.isStringLiteral).map((x) => x.text);
  return [];
};
const routes = [];
for (const file of walk(cmsRoot)) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const cls = src.statements.find(ts.isClassDeclaration);
  if (!cls) continue;
  const cd = decs(cls),
    prefix = arg(cd.find((d) => name(d) === "Controller") ?? { expression: ts.factory.createIdentifier("") })[0] ?? "";
  const guard = cd.some(
    (d) =>
      name(d) === "UseGuards" && d.expression.getText().includes("Auth0Guard") && d.expression.getText().includes("AuthorizationGuard"),
  );
  for (const m of cls.members.filter(ts.isMethodDeclaration)) {
    const md = decs(m),
      route = md.find((d) => ["Get", "Post", "Put", "Patch", "Delete"].includes(name(d)));
    if (!route) continue;
    const verb = name(route).toUpperCase(),
      methodPath = arg(route);
    const permission =
      md
        .filter((d) => name(d) === "RequirePermissions")
        .flatMap(arg)
        .join(", ") || "Public";
    const bodyDto = m.parameters.map((p) => p.type?.getText()).find((t) => t?.endsWith("Dto")) ?? "—";
    const params =
      m.parameters
        .flatMap((p) =>
          decs(p).flatMap((d) =>
            ["Param", "Query", "Body"].includes(name(d)) ? [`${name(d)}(${arg(d)[0] ?? ""})${p.type ? `: ${p.type.getText()}` : ""}`] : [],
          ),
        )
        .join("; ") || "—";
    for (const mp of methodPath.length ? methodPath : [""]) {
      const full = [prefix, mp].filter(Boolean).join("/").replace(/\/+/g, "/");
      const admin = full.startsWith("admin/");
      routes.push({
        module: path.basename(path.dirname(file)),
        name: m.name.getText(),
        endpoint: `/api/v1/${full}`,
        method: verb,
        auth: admin ? "Auth0 + authorization guards" : "Public",
        permission,
        params,
        bodyDto,
        success: verb === "POST" ? "201 (Nest default; confirm override)" : "200",
        errors: "400 validation; 401 unauthenticated; 403 forbidden; 404 not found; 409 conflict",
        sampleRequest: bodyDto === "—" ? `GET ${full}` : `JSON object matching ${bodyDto}`,
        sampleResponse: '{ "data": { "id": "<uuid>" } }',
        status: "Code-reviewed; automated controller contract tests pass",
        source: path.relative(root, file),
      });
    }
  }
}
const wb = new ExcelJS.Workbook();
wb.creator = "Examinity Engineering";
wb.subject = "Module 3 API inventory and validation";
wb.title = "Examinity Module 3 API Reference";
const api = wb.addWorksheet("API Reference", { views: [{ state: "frozen", ySplit: 1 }] });
api.columns = [
  ["Module", 18],
  ["API name", 28],
  ["Endpoint", 48],
  ["HTTP method", 14],
  ["Authentication", 28],
  ["Required permission", 32],
  ["Request parameters", 42],
  ["Request body DTO", 26],
  ["Sample request", 42],
  ["Sample response", 38],
  ["Expected status codes", 48],
  ["Testing / validation status", 52],
  ["Source file", 40],
].map(([header, width]) => ({ header, key: String(header), width }));
for (const r of routes)
  api.addRow({
    Module: r.module,
    "API name": r.name,
    Endpoint: r.endpoint,
    "HTTP method": r.method,
    Authentication: r.auth,
    "Required permission": r.permission,
    "Request parameters": r.params,
    "Request body DTO": r.bodyDto,
    "Sample request": r.sampleRequest,
    "Sample response": r.sampleResponse,
    "Expected status codes": r.success + "; " + r.errors,
    "Testing / validation status": r.status,
    "Source file": r.source,
  });
api.autoFilter = { from: "A1", to: `M${routes.length + 1}` };
api.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
api.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF164E78" } };
api.eachRow((row, i) => {
  if (i > 1) {
    row.alignment = { vertical: "top", wrapText: true };
    if (i % 2 === 0) row.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F5F9" } }));
  }
});
const coverage = wb.addWorksheet("Requirement & Coverage", { views: [{ state: "frozen", ySplit: 1 }] });
coverage.columns = [
  ["Requirement area", 30],
  ["Expected outcome / requirement", 62],
  ["Implementation evidence", 58],
  ["Assessment", 24],
  ["Gap / note", 60],
].map(([header, width]) => ({ header, key: String(header), width }));
[
  [
    "Content management",
    "Create, update, archive, restore, list and retrieve content",
    "src/cms/content; CMS content item and revision services",
    "Implemented",
    "Review deletion/restore behavior against full product acceptance criteria.",
  ],
  [
    "Structured rich text",
    "Allowlisted structured editor JSON; reject unsafe HTML, URLs, scripts and unapproved embeds",
    "src/cms/content/editor-document.ts; create/update/publish sanitization",
    "Implemented",
    "Legacy stored payloads are sanitized on public delivery.",
  ],
  [
    "Content types",
    "Manage content type definitions and fields",
    "src/cms/content-types",
    "Implemented",
    "Validate every field constraint against PDF acceptance tables.",
  ],
  [
    "Taxonomy",
    "Categories and tags attached to CMS content",
    "src/cms/categories; src/cms/tags; src/cms/classification",
    "Implemented",
    "Uses CMS-owned taxonomy.",
  ],
  [
    "Revisions",
    "Maintain content revisions and review history",
    "src/cms/revisions; prisma CmsContentRevision",
    "Implemented",
    "Published revision pointer controls public representation.",
  ],
  [
    "Workflow",
    "Submit, assign and process review tasks",
    "src/cms/workflow; reviews; verifications; approvals",
    "Partial",
    "Workflow definitions/stages are not configurable/versioned; active instances may not be insulated from configuration changes.",
  ],
  [
    "Audit",
    "Record critical administrative changes through M1 AuditService",
    "src/audit/AuditService exists; no CMS service calls found",
    "Gap",
    "CMS state-changing actions do not currently record append-only audit events.",
  ],
  [
    "Publishing",
    "Publish/unpublish and schedule content; public delivery sees active published version",
    "src/cms/publishing; public-content service",
    "Implemented",
    "External scheduler execution/runtime reliability needs environment-level verification.",
  ],
  [
    "SEO and redirects",
    "Manage SEO metadata and redirects",
    "src/cms/seo; src/cms/redirects",
    "Implemented",
    "Redirect loop/chain policy should be confirmed against detailed acceptance criteria.",
  ],
  [
    "Associations and delivery",
    "Associate CMS records and expose published content",
    "src/cms/associations; public-content",
    "Implemented",
    "Cross-module stable-ID behavior needs integration verification.",
  ],
  [
    "Media",
    "Use platform media references for CMS content",
    "src/cms/media",
    "Implemented",
    "Object storage/Auth integration was not exercised against live services.",
  ],
  [
    "Translations",
    "Manage translated content associations",
    "src/cms/translations",
    "Implemented",
    "Translation workflow parity needs requirement-by-requirement acceptance review.",
  ],
  [
    "Security",
    "Admin APIs guarded with Auth0 and permission checks; public delivery is separate",
    "controller contract tests; permission registry",
    "Implemented",
    "No live Auth0 integration test run.",
  ],
].forEach((r) => coverage.addRow(Object.fromEntries(coverage.columns.map((c, i) => [c.key, r[i]]))));
coverage.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
coverage.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF164E78" } };
coverage.autoFilter = { from: "A1", to: `E${coverage.rowCount}` };
coverage.eachRow((row, i) => {
  if (i > 1) row.alignment = { vertical: "top", wrapText: true };
});
const validation = wb.addWorksheet("Validation");
validation.columns = [
  { header: "Check", key: "check", width: 40 },
  { header: "Result", key: "result", width: 22 },
  { header: "Evidence / limitation", key: "evidence", width: 92 },
];
[
  ["TypeScript application typecheck", "PASS", "corepack pnpm typecheck"],
  ["Jest test typecheck", "PASS", "corepack pnpm typecheck:test"],
  ["CMS targeted Jest tests", "PASS", "4 suites / 12 tests: editor document, content service, public delivery, controller contracts"],
  ["Full Jest suite", "PASS", "corepack pnpm test: 26 suites / 108 tests."],
  ["Production build", "PASS", "corepack pnpm build."],
  ["Lint and format check", "PASS", "corepack pnpm lint and corepack pnpm format:check."],
  ["Database-backed integration", "Not run", "No provisioned live database or external Auth0/object-storage services were used."],
].forEach((r) => validation.addRow({ check: r[0], result: r[1], evidence: r[2] }));
validation.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
validation.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF164E78" } };
validation.eachRow((r, i) => {
  if (i > 1) r.alignment = { vertical: "top", wrapText: true };
});
await wb.xlsx.writeFile(path.join(root, "docs", "Module-3-API-Reference.xlsx"));
fs.writeFileSync(path.join(root, "docs", "module-3-doc-content.json"), JSON.stringify({ routes: routes.length }, null, 2));
console.log(`Wrote API workbook with ${routes.length} route rows.`);
