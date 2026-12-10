import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const postmanDir = resolve(import.meta.dirname, "..", "postman");
const sourcePath = resolve(postmanDir, "Examinity-Admin-QA.postman_collection.json");
const hasAdminQaSource = existsSync(sourcePath);
const source = hasAdminQaSource
  ? JSON.parse(await readFile(sourcePath, "utf8"))
  : { auth: { type: "bearer", bearer: [{ key: "token", value: "{{apiAccessToken}}", type: "string" }] }, item: [] };
const clone = (value) => structuredClone(value);
const module2 = source.item.find((item) => item.name.includes("Module 2"));
const module3 = source.item.find((item) => item.name.includes("Module-4 CMS"));
const module1 = source.item.filter((item) => item !== module2 && item !== module3).map(clone);

if (hasAdminQaSource && (!module2 || !module3))
  throw new Error("Module 2 or Module 3 folder was not found in Examinity-Admin-QA.postman_collection.json.");

const cmsRequest = (name, method, path, body) => ({
  name,
  request: {
    method,
    header: body ? [{ key: "Content-Type", value: "application/json" }] : [],
    body: body ? { mode: "raw", raw: JSON.stringify(body, null, 2) } : undefined,
    url: { raw: `{{baseUrl}}/api/v1${path}`, host: ["{{baseUrl}}"], path: ["api", "v1", ...path.split("/").filter(Boolean)] },
  },
});
const cmsFolder = (name, requests) => ({
  name,
  item: requests.map(([label, method, path, body]) => cmsRequest(label, method, path, body)),
});
const cms = [
  cmsFolder("01 - Content", [
    [
      "Create content",
      "POST",
      "/admin/cms/content",
      {
        contentTypeId: "{{cmsContentTypeId}}",
        contentKey: "{{cmsContentKey}}",
        title: "CMS content",
        slug: "cms-content",
        body: { schemaVersion: 1, type: "doc", content: [] },
      },
    ],
    ["List content", "GET", "/admin/cms/content?page=1&limit=20"],
    ["Get content", "GET", "/admin/cms/content/{{cmsContentId}}"],
    [
      "Update content",
      "PATCH",
      "/admin/cms/content/{{cmsContentId}}",
      { revisionId: "{{cmsRevisionId}}", expectedVersion: 1, title: "Updated CMS content" },
    ],
    ["Delete content", "DELETE", "/admin/cms/content/{{cmsContentId}}"],
    ["Archive content", "POST", "/admin/cms/content/{{cmsContentId}}/archive", { reason: "Archive request" }],
    ["Restore content", "POST", "/admin/cms/content/{{cmsContentId}}/restore"],
  ]),
  cmsFolder("02 - Revisions and workflow", [
    ["List revisions", "GET", "/admin/cms/content/{{cmsContentId}}/revisions"],
    ["Create revision", "POST", "/admin/cms/content/{{cmsContentId}}/revisions", { sourceRevisionId: "{{cmsRevisionId}}", locale: "en" }],
    ["Get revision", "GET", "/admin/cms/revisions/{{cmsRevisionId}}"],
    ["Compare revisions", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/compare/{{cmsOtherRevisionId}}"],
    ["Submit revision", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/submit", { comment: "Ready for review" }],
    ["List tasks", "GET", "/admin/cms/workflow/tasks"],
    ["Get task", "GET", "/admin/cms/workflow/tasks/{{cmsTaskId}}"],
    ["Assign task", "POST", "/admin/cms/workflow/tasks/{{cmsTaskId}}/assign", { userId: "{{cmsUserId}}" }],
    ["Reassign task", "POST", "/admin/cms/workflow/tasks/{{cmsTaskId}}/reassign", { userId: "{{cmsUserId}}" }],
  ]),
  cmsFolder("03 - Review, verification, approval", [
    ["Review queue", "GET", "/admin/cms/reviews/queue"],
    ["Get review", "GET", "/admin/cms/reviews/{{cmsTaskId}}"],
    ["Approve review", "POST", "/admin/cms/reviews/{{cmsTaskId}}/approve", { comments: "Approved", fieldComments: [] }],
    ["Request review changes", "POST", "/admin/cms/reviews/{{cmsTaskId}}/request-changes", { comments: "Changes required" }],
    ["Verification queue", "GET", "/admin/cms/verifications/queue"],
    ["Get verification", "GET", "/admin/cms/verifications/{{cmsTaskId}}"],
    ["Verify", "POST", "/admin/cms/verifications/{{cmsTaskId}}/verify", { verificationNotes: "Verified", sourceIds: [] }],
    ["Request verification changes", "POST", "/admin/cms/verifications/{{cmsTaskId}}/request-changes", { comments: "Changes required" }],
    ["Approval queue", "GET", "/admin/cms/approvals/queue"],
    ["Get approval", "GET", "/admin/cms/approvals/{{cmsTaskId}}"],
    ["Approve", "POST", "/admin/cms/approvals/{{cmsTaskId}}/approve", { comments: "Approved" }],
    ["Request approval changes", "POST", "/admin/cms/approvals/{{cmsTaskId}}/request-changes", { comments: "Changes required" }],
  ]),
  cmsFolder("04 - Content types and taxonomy", [
    ["List content types", "GET", "/admin/cms/content-types"],
    ["Create content type", "POST", "/admin/cms/content-types", { code: "ARTICLE", name: "Article" }],
    ["Get content type", "GET", "/admin/cms/content-types/{{cmsContentTypeId}}"],
    ["Update content type", "PATCH", "/admin/cms/content-types/{{cmsContentTypeId}}", { name: "Article" }],
    ["Deactivate content type", "POST", "/admin/cms/content-types/{{cmsContentTypeId}}/deactivate"],
    ["List categories", "GET", "/admin/cms/categories"],
    ["Create category", "POST", "/admin/cms/categories", { name: "Guides", slug: "guides" }],
    ["Get category", "GET", "/admin/cms/categories/{{cmsCategoryId}}"],
    ["Update category", "PATCH", "/admin/cms/categories/{{cmsCategoryId}}", { name: "Guides", slug: "guides" }],
    ["Deactivate category", "POST", "/admin/cms/categories/{{cmsCategoryId}}/deactivate"],
    ["List tags", "GET", "/admin/cms/tags"],
    ["Create tag", "POST", "/admin/cms/tags", { name: "Preparation", slug: "preparation" }],
    ["Update tag", "PATCH", "/admin/cms/tags/{{cmsTagId}}", { name: "Preparation", slug: "preparation" }],
    ["Deactivate tag", "POST", "/admin/cms/tags/{{cmsTagId}}/deactivate"],
    ["Get content categories", "GET", "/admin/cms/content/{{cmsContentId}}/categories"],
    [
      "Replace content categories",
      "POST",
      "/admin/cms/content/{{cmsContentId}}/categories",
      { items: [{ categoryId: "{{cmsCategoryId}}", isPrimary: true }] },
    ],
    ["Get content tags", "GET", "/admin/cms/content/{{cmsContentId}}/tags"],
    ["Replace content tags", "PUT", "/admin/cms/content/{{cmsContentId}}/tags", { tagIds: ["{{cmsTagId}}"] }],
  ]),
  cmsFolder("05 - Associations, media, sources", [
    ["Exam references", "GET", "/admin/cms/exam-references?search={{cmsExamSearch}}"],
    ["List exam associations", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/exam-associations"],
    [
      "Replace exam associations",
      "PUT",
      "/admin/cms/revisions/{{cmsRevisionId}}/exam-associations",
      { items: [{ examId: "{{examId}}", associationType: "EXAM", isPrimary: true }] },
    ],
    ["List media", "GET", "/admin/cms/media"],
    ["Attach media", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/media", { mediaId: "{{mediaId}}", usageType: "COVER" }],
    ["Update media", "PATCH", "/admin/cms/revisions/{{cmsRevisionId}}/media/{{mediaId}}", { altText: "Cover image" }],
    ["Detach media", "DELETE", "/admin/cms/revisions/{{cmsRevisionId}}/media/{{mediaId}}"],
    ["List sources", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/sources"],
    [
      "Create source",
      "POST",
      "/admin/cms/revisions/{{cmsRevisionId}}/sources",
      { sourceName: "Official source", sourceUrl: "https://example.gov.in" },
    ],
    ["Update source", "PATCH", "/admin/cms/sources/{{cmsSourceId}}", { sourceName: "Updated official source" }],
    ["Delete source", "DELETE", "/admin/cms/sources/{{cmsSourceId}}"],
  ]),
  cmsFolder("06 - Publishing, translation, SEO", [
    ["Publish", "POST", "/admin/cms/revisions/{{cmsRevisionId}}/publish", { comment: "Publish content" }],
    [
      "Schedule",
      "POST",
      "/admin/cms/revisions/{{cmsRevisionId}}/schedule",
      { scheduledAt: "2030-01-01T09:00:00Z", timeZone: "Asia/Kolkata" },
    ],
    ["Cancel schedule", "POST", "/admin/cms/scheduled/{{cmsScheduleId}}/cancel"],
    ["Publishing queue", "GET", "/admin/cms/publishing/queue"],
    ["Publication history", "GET", "/admin/cms/publishing/history"],
    ["Unpublish", "POST", "/admin/cms/content/{{cmsContentId}}/unpublish"],
    ["List translations", "GET", "/admin/cms/content/{{cmsContentId}}/translations"],
    [
      "Create translation",
      "POST",
      "/admin/cms/content/{{cmsContentId}}/translations",
      { locale: "hi", sourceRevisionId: "{{cmsRevisionId}}" },
    ],
    ["Update translation", "PATCH", "/admin/cms/translations/{{cmsTranslationId}}", { translationStatus: "IN_PROGRESS" }],
    ["Mark translation outdated", "POST", "/admin/cms/translations/{{cmsTranslationId}}/mark-outdated"],
    ["Get SEO", "GET", "/admin/cms/revisions/{{cmsRevisionId}}/seo"],
    ["Update SEO", "PUT", "/admin/cms/revisions/{{cmsRevisionId}}/seo", { metaTitle: "CMS title", metaDescription: "CMS description" }],
  ]),
  cmsFolder("07 - Redirects and reporting", [
    ["List redirects", "GET", "/admin/cms/redirects"],
    ["Create redirect", "POST", "/admin/cms/redirects", { sourcePath: "/old-path", targetPath: "/new-path", redirectType: 301 }],
    ["Update redirect", "PATCH", "/admin/cms/redirects/{{cmsRedirectId}}", { targetPath: "/new-path" }],
    ["Deactivate redirect", "DELETE", "/admin/cms/redirects/{{cmsRedirectId}}"],
    ["CMS dashboard", "GET", "/admin/cms/dashboard"],
    ["Content production report", "GET", "/admin/cms/reports/content-production"],
    ["Workflow report", "GET", "/admin/cms/reports/workflow-performance"],
    ["Publication report", "GET", "/admin/cms/reports/publication-history"],
  ]),
  cmsFolder("08 - Public content", [
    ["List public content", "GET", "/public/content?page=1&limit=20"],
    ["Get by slug", "GET", "/public/content/{{cmsSlug}}"],
    ["Get by content ID", "GET", "/public/content/id/{{cmsContentId}}"],
    ["Get for exam", "GET", "/public/content/exams/{{examId}}"],
  ]),
];

const questionRequest = (name, method, path, body, test) => ({
  name,
  request: {
    method,
    header: body ? [{ key: "Content-Type", value: "application/json" }] : [],
    ...(body ? { body: { mode: "raw", raw: JSON.stringify(body, null, 2), options: { raw: { language: "json" } } } } : {}),
    url: {
      raw: `{{baseUrl}}/question-bank${path}`,
      host: ["{{baseUrl}}"],
      path: ["api", "v1", "question-bank", ...path.split("/").filter(Boolean)],
    },
  },
  response: [],
  ...(test ? { event: [{ listen: "test", script: { type: "text/javascript", exec: test } }] } : {}),
});
const questionPayload = {
  question_type: "MCQ_SINGLE",
  primary_language: "en-IN",
  difficulty: "EASY",
  cognitive_level: "REMEMBER",
  source_type: "ORIGINAL",
  default_marks: 1,
  default_negative_marks: 0,
  languages: [
    {
      language_code: "en-IN",
      stem: { text: "What is the capital of India?" },
      options: [
        { key: "A", text: "Mumbai" },
        { key: "B", text: "New Delhi" },
      ],
      answer: { type: "OPTION_KEYS", correctOptionKeys: ["B"] },
      explanation: { text: "New Delhi is the capital of India." },
    },
  ],
  classifications: [
    {
      exam_id: "{{m2ExamId}}",
      exam_cycle_id: "{{m2CycleId}}",
      subject_id: "{{m2SyllabusSubjectId}}",
      topic_id: "{{m2SyllabusTopicId}}",
      is_primary: true,
    },
  ],
};
const qbm = [
  {
    name: "01 - Questions and search",
    description: "Run after the Module 2 exam, cycle, subject, and topic variables have been captured.",
    item: [
      questionRequest("Create draft question", "POST", "/questions", questionPayload, [
        "pm.response.to.have.status(201);",
        "const data = pm.response.json().data; pm.environment.set('questionId', data.id);",
        "pm.test('question draft was created', () => pm.expect(data.question_code).to.match(/^QBM-/));",
      ]),
      questionRequest("List questions", "GET", "/questions?page=1&limit=25"),
      questionRequest("Get question and capture row version", "GET", "/questions/{{questionId}}", undefined, [
        "pm.response.to.have.status(200);",
        "pm.environment.set('questionRowVersion', pm.response.json().data.rowVersion);",
      ]),
      questionRequest("Preview question without answer", "GET", "/questions/{{questionId}}/preview"),
      questionRequest(
        "Update draft question",
        "PATCH",
        "/questions/{{questionId}}",
        { ...questionPayload, difficulty: "MODERATE", expected_row_version: "{{questionRowVersion}}" },
        ["pm.response.to.have.status(200);", "pm.environment.set('questionRowVersion', pm.response.json().data.row_version);"],
      ),
      questionRequest("Duplicate question", "POST", "/questions/{{questionId}}/duplicate"),
      questionRequest("Get question usage", "GET", "/questions/{{questionId}}/usage"),
      questionRequest("Passage children", "GET", "/questions/{{questionId}}/passage-children"),
      questionRequest("Search questions", "GET", "/search?query=QBM&page=1&limit=25"),
    ],
  },
  {
    name: "02 - Versions",
    item: [
      questionRequest("List versions and capture latest version", "GET", "/questions/{{questionId}}/versions", undefined, [
        "pm.response.to.have.status(200);",
        "const item = pm.response.json().data[0]; if (item) pm.environment.set('questionVersionId', item.id);",
      ]),
      questionRequest("Get version", "GET", "/questions/{{questionId}}/versions/{{questionVersionId}}"),
      questionRequest("Create a new version", "POST", "/questions/{{questionId}}/versions", { source_version_id: "{{questionVersionId}}" }),
      questionRequest("Compare version", "GET", "/questions/{{questionId}}/versions/{{questionVersionId}}/diff"),
      questionRequest("Validate version", "POST", "/questions/{{questionId}}/versions/{{questionVersionId}}/validate"),
      questionRequest("Get protected authoring version", "GET", "/questions/{{questionId}}/versions/{{questionVersionId}}/authoring"),
    ],
  },
  {
    name: "03 - Languages",
    item: [
      questionRequest("List languages", "GET", "/questions/{{questionId}}/languages"),
      questionRequest(
        "Add Hindi language",
        "POST",
        "/questions/{{questionId}}/languages",
        {
          language_code: "hi-IN",
          stem: { text: "भारत की राजधानी क्या है?" },
          options: [
            { key: "A", text: "मुंबई" },
            { key: "B", text: "नई दिल्ली" },
          ],
          answer: { type: "OPTION_KEYS", correctOptionKeys: ["B"] },
        },
        ["pm.response.to.have.status(201);", "pm.environment.set('questionLanguageId', pm.response.json().data.id);"],
      ),
      questionRequest("Update Hindi language", "PATCH", "/questions/{{questionId}}/languages/{{questionLanguageId}}", {
        explanation: { text: "नई दिल्ली भारत की राजधानी है।" },
      }),
      questionRequest("Validate Hindi language", "POST", "/questions/{{questionId}}/languages/{{questionLanguageId}}/validate"),
      questionRequest("Delete Hindi language", "DELETE", "/questions/{{questionId}}/languages/{{questionLanguageId}}"),
    ],
  },
  {
    name: "04 - Lifecycle",
    description:
      "Submit a validated draft before entering review. Retirement and restoration require a currently published or retired question respectively.",
    item: [
      questionRequest("Submit question for review", "POST", "/questions/{{questionId}}/submit", {
        version_id: "{{questionVersionId}}",
        comments: "Submitted for academic review.",
      }),
      questionRequest("Retire published question", "POST", "/questions/{{questionId}}/retire", { reason: "Question content is outdated." }),
      questionRequest("Restore retired question", "POST", "/questions/{{questionId}}/restore", { reason: "Question was revalidated." }),
    ],
  },
  {
    name: "05 - Review",
    description:
      "Set questionId and questionVersionId to a submitted test question before running a decision path. Request-changes and reject require separate fresh submitted versions.",
    item: [
      questionRequest("Review queue", "GET", "/review-queue"),
      questionRequest("Assign reviewer", "POST", "/questions/{{questionId}}/assign-reviewer", {
        version_id: "{{questionVersionId}}",
        reviewer_user_id: "{{userId}}",
        comments: "Please verify the question and answer configuration.",
      }),
      questionRequest("Claim review", "POST", "/questions/{{questionId}}/claim-review", { version_id: "{{questionVersionId}}" }),
      questionRequest("Submit approved review", "POST", "/questions/{{questionId}}/reviews", {
        version_id: "{{questionVersionId}}",
        decision: "APPROVE_REVIEW",
        comments: "Academic accuracy verified.",
      }),
      questionRequest("Get review history", "GET", "/questions/{{questionId}}/reviews?version_id={{questionVersionId}}"),
      questionRequest("Request changes", "POST", "/questions/{{questionId}}/request-changes", {
        version_id: "{{questionVersionId}}",
        comments: "Please clarify the explanation.",
      }),
      questionRequest("Reject question", "POST", "/questions/{{questionId}}/reject", {
        version_id: "{{questionVersionId}}",
        comments: "The question has an invalid answer configuration.",
      }),
    ],
  },
  {
    name: "06 - Approval",
    description:
      "Use a second authorised administrator token for approval. The API rejects self-approval by the question creator. The question must have an APPROVE_REVIEW decision first.",
    item: [
      questionRequest("Approval queue", "GET", "/approval-queue"),
      questionRequest("Approve reviewed question", "POST", "/questions/{{questionId}}/approve", {
        version_id: "{{questionVersionId}}",
        comments: "Approved for publication.",
      }),
      questionRequest("Return reviewed question for changes", "POST", "/questions/{{questionId}}/return-for-changes", {
        version_id: "{{questionVersionId}}",
        comments: "Please correct the explanation before approval.",
      }),
    ],
  },
  {
    name: "07 - Publication",
    description:
      "Publication and scheduling require an approved version. Use separate approved test versions for immediate publish and scheduled-publication paths.",
    item: [
      questionRequest("Publication queue", "GET", "/publication-queue"),
      questionRequest("Published questions", "GET", "/published"),
      questionRequest("Scheduled questions", "GET", "/scheduled"),
      questionRequest("Retired questions", "GET", "/retired"),
      questionRequest("Publish approved question", "POST", "/questions/{{questionId}}/publish", {
        version_id: "{{questionVersionId}}",
        comments: "Approved publication.",
      }),
      questionRequest("Schedule approved question", "POST", "/questions/{{questionId}}/schedule", {
        version_id: "{{questionVersionId}}",
        publish_at: "2030-01-01T10:00:00.000Z",
        timezone: "Asia/Kolkata",
      }),
      questionRequest("Cancel scheduled publication", "POST", "/questions/{{questionId}}/cancel-schedule", {
        comments: "Schedule is no longer required.",
      }),
      questionRequest("Unpublish question", "POST", "/questions/{{questionId}}/unpublish", {
        reason: "Publication was withdrawn for correction.",
      }),
    ],
  },
  {
    name: "08 - Catalog",
    item: [
      questionRequest("List question types", "GET", "/question-types"),
      questionRequest("List difficulty levels", "GET", "/difficulty-levels"),
      questionRequest("List cognitive levels", "GET", "/cognitive-levels"),
      questionRequest("List source types", "GET", "/source-types"),
      questionRequest("List tags", "GET", "/tags?page=1&limit=25"),
      questionRequest("Create tag", "POST", "/tags", { name: "Postman catalog tag", description: "Created by Module 4 Postman flow." }, [
        "pm.response.to.have.status(201);",
        "pm.environment.set('questionTagId', pm.response.json().data.id);",
      ]),
      questionRequest("Update tag", "PATCH", "/tags/{{questionTagId}}", { name: "Updated Postman catalog tag" }),
      questionRequest("Deactivate tag", "DELETE", "/tags/{{questionTagId}}"),
    ],
  },
  {
    name: "09 - Imports",
    description: "Create a completed M1 media asset and set mediaId before use.",
    item: [
      questionRequest("Import templates", "GET", "/imports/templates"),
      questionRequest(
        "Create import job",
        "POST",
        "/imports",
        {
          file_media_id: "{{mediaId}}",
          file_name: "questions.json",
          import_format: "JSON",
          idempotency_key: "qbm-postman-import-001",
          rows: [{ raw_data: { question_type: "MCQ_SINGLE", primary_language: "en-IN", difficulty: "EASY", source_type: "ORIGINAL" } }],
        },
        ["pm.response.to.have.status(201);", "pm.environment.set('questionImportJobId', pm.response.json().data.id);"],
      ),
      questionRequest("List import jobs", "GET", "/imports"),
      questionRequest("Get import job", "GET", "/imports/{{questionImportJobId}}"),
      questionRequest("Validate import", "POST", "/imports/{{questionImportJobId}}/validate"),
      questionRequest("Get import errors", "GET", "/imports/{{questionImportJobId}}/errors"),
      questionRequest("Preview import", "GET", "/imports/{{questionImportJobId}}/preview"),
      questionRequest("Confirm import", "POST", "/imports/{{questionImportJobId}}/confirm"),
      questionRequest("Retry import", "POST", "/imports/{{questionImportJobId}}/retry"),
    ],
  },
  {
    name: "10 - Configuration",
    item: [
      questionRequest("List Question Bank configuration", "GET", "/configuration"),
      questionRequest("Update Question Bank configuration", "PATCH", "/configuration", {
        key: "qbm.option_limits",
        value: { minimum_mcq_options: 2, maximum_mcq_options: 6 },
        reason: "Postman configuration check.",
      }),
    ],
  },
  {
    name: "11 - Analytics",
    description:
      "Read-only Question Bank metrics. These requests require question.read and need no setup beyond existing Question Bank data.",
    item: [
      questionRequest("Analytics overview", "GET", "/analytics/overview"),
      questionRequest("Analytics dashboard", "GET", "/analytics/dashboard"),
      questionRequest("Analytics by exam", "GET", "/analytics/by-exam"),
      questionRequest("Analytics by subject", "GET", "/analytics/by-subject"),
      questionRequest("Analytics by topic", "GET", "/analytics/by-topic"),
      questionRequest("Analytics by type", "GET", "/analytics/by-type"),
      questionRequest("Analytics by difficulty", "GET", "/analytics/by-difficulty"),
      questionRequest("Analytics by language", "GET", "/analytics/by-language"),
      questionRequest("Analytics lifecycle", "GET", "/analytics/lifecycle"),
    ],
  },
  {
    name: "12 - Downstream consumers",
    description:
      "Server-to-server APIs requiring question.consume. These return answer configuration only to explicitly authorized consumers.",
    item: [
      questionRequest("Resolve current published question", "GET", "/published/questions/{{questionId}}"),
      questionRequest("Resolve published historical version", "GET", "/published/questions/{{questionId}}/versions/{{questionVersionId}}"),
      questionRequest("Bulk resolve published versions", "POST", "/published/questions/bulk-resolve", {
        references: [{ question_id: "{{questionId}}", version_id: "{{questionVersionId}}" }],
      }),
      questionRequest("Register question usage", "POST", "/question-usages", {
        question_id: "{{questionId}}",
        version_id: "{{questionVersionId}}",
        consumer_module: "ASSESSMENT",
        consumer_object_id: "postman-assessment-001",
        consumer_object_type: "ASSESSMENT",
      }),
    ],
  },
  {
    name: "99 - Cleanup",
    description:
      "Run only after the version and language requests. Deletes the draft test question through the supported soft-delete endpoint.",
    item: [questionRequest("Soft-delete draft question", "DELETE", "/questions/{{questionId}}")],
  },
];

const collection = {
  info: {
    _postman_id: "3df442ad-3d7e-4ee5-a2e9-examinity-modules-api",
    name: "Examinity Modules API",
    description:
      "Organized API collection derived from Examinity Admin API - QA Runbook. Use the shared Examinity Module 1 environment and run Module 1 authentication before protected Module 2 or Module 3 requests.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  auth: clone(source.auth),
  ...(hasAdminQaSource
    ? {}
    : {
        variable: [
          { key: "baseUrl", value: "http://localhost:4000/api/v1" },
          { key: "apiAccessToken", value: "" },
        ],
      }),
  item: [
    ...(hasAdminQaSource
      ? [
          {
            name: "Module 1 - Auth and Admin",
            description: "Authentication, identity, administration, roles, sessions, configuration, audit, and media APIs.",
            item: module1,
          },
          {
            name: "Module 2 - Exam Management",
            description: "Exam-management APIs copied from the Admin QA runbook.",
            item: clone(module2.item),
          },
          {
            name: "Module 3 - CMS",
            description:
              "Actual implemented Module 3 CMS routes. CMS requests use collection variables for IDs created during testing; no QA-only dummy or expected-error requests are included.",
            item: cms,
          },
        ]
      : []),
    {
      name: "Module 4 - Question Bank",
      description: "Complete Module 4 Question Bank API collection: authoring, workflow, catalog, imports, and analytics.",
      item: qbm,
    },
  ],
};

await mkdir(postmanDir, { recursive: true });
await writeFile(resolve(postmanDir, "Examinity-Modules-API.postman_collection.json"), `${JSON.stringify(collection, null, 2)}\n`);
console.log("Wrote postman/Examinity-Modules-API.postman_collection.json");
