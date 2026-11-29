import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const postmanDir = resolve(import.meta.dirname, "..", "postman");
const source = JSON.parse(await readFile(resolve(postmanDir, "Examinity-Admin-QA.postman_collection.json"), "utf8"));
const clone = (value) => structuredClone(value);
const module2 = source.item.find((item) => item.name.includes("Module 2"));
const module3 = source.item.find((item) => item.name.includes("Module-4 CMS"));
const module1 = source.item.filter((item) => item !== module2 && item !== module3).map(clone);

if (!module2 || !module3) throw new Error("Module 2 or Module 3 folder was not found in Examinity-Admin-QA.postman_collection.json.");

const cmsRequest = (name, method, path, body) => ({
  name,
  request: {
    method,
    header: body ? [{ key: "Content-Type", value: "application/json" }] : [],
    body: body ? { mode: "raw", raw: JSON.stringify(body, null, 2) } : undefined,
    url: { raw: `{{baseUrl}}/api/v1${path}`, host: ["{{baseUrl}}"], path: ["api", "v1", ...path.split("/").filter(Boolean)] },
  },
});
const cmsFolder = (name, requests) => ({ name, item: requests.map(([label, method, path, body]) => cmsRequest(label, method, path, body)) });
const cms = [
  cmsFolder("01 - Content", [
    ["Create content", "POST", "/admin/cms/content", { contentTypeId: "{{cmsContentTypeId}}", contentKey: "{{cmsContentKey}}", title: "CMS content", slug: "cms-content", body: { schemaVersion: 1, type: "doc", content: [] } }],
    ["List content", "GET", "/admin/cms/content?page=1&limit=20"], ["Get content", "GET", "/admin/cms/content/{{cmsContentId}}"],
    ["Update content", "PATCH", "/admin/cms/content/{{cmsContentId}}", { revisionId: "{{cmsRevisionId}}", expectedVersion: 1, title: "Updated CMS content" }],
    ["Delete content", "DELETE", "/admin/cms/content/{{cmsContentId}}"], ["Archive content", "POST", "/admin/cms/content/{{cmsContentId}}/archive", { reason: "Archive request" }], ["Restore content", "POST", "/admin/cms/content/{{cmsContentId}}/restore"],
  ]),
  cmsFolder("02 - Revisions and workflow", [
    ["List revisions", "GET", "/admin/cms/content/{{cmsContentId}}/revisions"], ["Create revision", "POST", "/admin/cms/content/{{cmsContentId}}/revisions", { sourceRevisionId: "{{cmsRevisionId}}", locale: "en" }], ["Get revision", "GET", "/admin/cms/revisions/{{cmsRevisionId}}"], ["Compare revisions", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/compare/{{cmsOtherRevisionId}}"], ["Submit revision", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/submit", { comment: "Ready for review" }], ["List tasks", "GET", "/admin/cms/workflow/tasks"], ["Get task", "GET", "/admin/cms/workflow/tasks/{{cmsTaskId}}"], ["Assign task", "POST", "/admin/cms/workflow/tasks/{{cmsTaskId}}/assign", { userId: "{{cmsUserId}}" }], ["Reassign task", "POST", "/admin/cms/workflow/tasks/{{cmsTaskId}}/reassign", { userId: "{{cmsUserId}}" }],
  ]),
  cmsFolder("03 - Review, verification, approval", [
    ["Review queue", "GET", "/admin/cms/reviews/queue"], ["Get review", "GET", "/admin/cms/reviews/{{cmsTaskId}}"], ["Approve review", "POST", "/admin/cms/reviews/{{cmsTaskId}}/approve", { comments: "Approved", fieldComments: [] }], ["Request review changes", "POST", "/admin/cms/reviews/{{cmsTaskId}}/request-changes", { comments: "Changes required" }], ["Verification queue", "GET", "/admin/cms/verifications/queue"], ["Get verification", "GET", "/admin/cms/verifications/{{cmsTaskId}}"], ["Verify", "POST", "/admin/cms/verifications/{{cmsTaskId}}/verify", { verificationNotes: "Verified", sourceIds: [] }], ["Request verification changes", "POST", "/admin/cms/verifications/{{cmsTaskId}}/request-changes", { comments: "Changes required" }], ["Approval queue", "GET", "/admin/cms/approvals/queue"], ["Get approval", "GET", "/admin/cms/approvals/{{cmsTaskId}}"], ["Approve", "POST", "/admin/cms/approvals/{{cmsTaskId}}/approve", { comments: "Approved" }], ["Request approval changes", "POST", "/admin/cms/approvals/{{cmsTaskId}}/request-changes", { comments: "Changes required" }],
  ]),
  cmsFolder("04 - Content types and taxonomy", [
    ["List content types", "GET", "/admin/cms/content-types"], ["Create content type", "POST", "/admin/cms/content-types", { code: "ARTICLE", name: "Article" }], ["Get content type", "GET", "/admin/cms/content-types/{{cmsContentTypeId}}"], ["Update content type", "PATCH", "/admin/cms/content-types/{{cmsContentTypeId}}", { name: "Article" }], ["Deactivate content type", "POST", "/admin/cms/content-types/{{cmsContentTypeId}}/deactivate"], ["List categories", "GET", "/admin/cms/categories"], ["Create category", "POST", "/admin/cms/categories", { name: "Guides", slug: "guides" }], ["Get category", "GET", "/admin/cms/categories/{{cmsCategoryId}}"], ["Update category", "PATCH", "/admin/cms/categories/{{cmsCategoryId}}", { name: "Guides", slug: "guides" }], ["Deactivate category", "POST", "/admin/cms/categories/{{cmsCategoryId}}/deactivate"], ["List tags", "GET", "/admin/cms/tags"], ["Create tag", "POST", "/admin/cms/tags", { name: "Preparation", slug: "preparation" }], ["Update tag", "PATCH", "/admin/cms/tags/{{cmsTagId}}", { name: "Preparation", slug: "preparation" }], ["Deactivate tag", "POST", "/admin/cms/tags/{{cmsTagId}}/deactivate"], ["Get content categories", "GET", "/admin/cms/content/{{cmsContentId}}/categories"], ["Replace content categories", "POST", "/admin/cms/content/{{cmsContentId}}/categories", { items: [{ categoryId: "{{cmsCategoryId}}", isPrimary: true }] }], ["Get content tags", "GET", "/admin/cms/content/{{cmsContentId}}/tags"], ["Replace content tags", "PUT", "/admin/cms/content/{{cmsContentId}}/tags", { tagIds: ["{{cmsTagId}}"] }],
  ]),
  cmsFolder("05 - Associations, media, sources", [
    ["Exam references", "GET", "/admin/cms/exam-references?search={{cmsExamSearch}}"], ["List exam associations", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/exam-associations"], ["Replace exam associations", "PUT", "/admin/cms/revisions/{{cmsRevisionId}}/exam-associations", { items: [{ examId: "{{examId}}", associationType: "EXAM", isPrimary: true }] }], ["List media", "GET", "/admin/cms/media"], ["Attach media", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/media", { mediaId: "{{mediaId}}", usageType: "COVER" }], ["Update media", "PATCH", "/admin/cms/revisions/{{cmsRevisionId}}/media/{{mediaId}}", { altText: "Cover image" }], ["Detach media", "DELETE", "/admin/cms/revisions/{{cmsRevisionId}}/media/{{mediaId}}"], ["List sources", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/sources"], ["Create source", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/sources", { sourceName: "Official source", sourceUrl: "https://example.gov.in" }], ["Update source", "PATCH", "/admin/cms/sources/{{cmsSourceId}}", { sourceName: "Updated official source" }], ["Delete source", "DELETE", "/admin/cms/sources/{{cmsSourceId}}"],
  ]),
  cmsFolder("06 - Publishing, translation, SEO", [
    ["Publish", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/publish", { comment: "Publish content" }], ["Schedule", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/schedule", { scheduledAt: "2030-01-01T09:00:00Z", timeZone: "Asia/Kolkata" }], ["Cancel schedule", "POST", "/admin/cms/scheduled/{{cmsScheduleId}}/cancel"], ["Publishing queue", "GET", "/admin/cms/publishing/queue"], ["Publication history", "GET", "/admin/cms/publishing/history"], ["Unpublish", "POST", "/admin/cms/content/{{cmsContentId}}/unpublish"], ["List translations", "GET", "/admin/cms/content/{{cmsContentId}}/translations"], ["Create translation", "POST", "/admin/cms/content/{{cmsContentId}}/translations", { locale: "hi", sourceRevisionId: "{{cmsRevisionId}}" }], ["Update translation", "PATCH", "/admin/cms/translations/{{cmsTranslationId}}", { translationStatus: "IN_PROGRESS" }], ["Mark translation outdated", "POST", "/admin/cms/translations/{{cmsTranslationId}}/mark-outdated"], ["Get SEO", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/seo"], ["Update SEO", "PUT", "/admin/cms/revisions/{{cmsRevisionId}}/seo", { metaTitle: "CMS title", metaDescription: "CMS description" }],
  ]),
  cmsFolder("07 - Redirects and reporting", [["List redirects", "GET", "/admin/cms/redirects"], ["Create redirect", "POST", "/admin/cms/redirects", { sourcePath: "/old-path", targetPath: "/new-path", redirectType: 301 }], ["Update redirect", "PATCH", "/admin/cms/redirects/{{cmsRedirectId}}", { targetPath: "/new-path" }], ["Deactivate redirect", "DELETE", "/admin/cms/redirects/{{cmsRedirectId}}"], ["CMS dashboard", "GET", "/admin/cms/dashboard"], ["Content production report", "GET", "/admin/cms/reports/content-production"], ["Workflow report", "GET", "/admin/cms/reports/workflow-performance"], ["Publication report", "GET", "/admin/cms/reports/publication-history"]]),
  cmsFolder("08 - Public content", [["List public content", "GET", "/public/content?page=1&limit=20"], ["Get by slug", "GET", "/public/content/{{cmsSlug}}"], ["Get by content ID", "GET", "/public/content/id/{{cmsContentId}}"], ["Get for exam", "GET", "/public/content/exams/{{examId}}"]]),
];

const collection = {
  info: {
    _postman_id: "3df442ad-3d7e-4ee5-a2e9-examinity-modules-api",
    name: "Examinity Modules API",
    description: "Organized API collection derived from Examinity Admin API - QA Runbook. Use the shared Examinity Module 1 environment and run Module 1 authentication before protected Module 2 or Module 3 requests.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  auth: clone(source.auth),
  item: [
    { name: "Module 1 - Auth and Admin", description: "Authentication, identity, administration, roles, sessions, configuration, audit, and media APIs.", item: module1 },
    { name: "Module 2 - Exam Management", description: "Exam-management APIs copied from the Admin QA runbook.", item: clone(module2.item) },
    { name: "Module 3 - CMS", description: "Actual implemented Module 3 CMS routes. CMS requests use collection variables for IDs created during testing; no QA-only dummy or expected-error requests are included.", item: cms },
  ],
};

await writeFile(resolve(postmanDir, "Examinity-Modules-API.postman_collection.json"), `${JSON.stringify(collection, null, 2)}\n`);
console.log("Wrote postman/Examinity-Modules-API.postman_collection.json");
