# Module 4: Question Bank Management

This document covers the implemented Module 4 slices: question authoring, versions, language variants, M3-backed workflow, catalog, imports, analytics, and downstream consumption.

## Setup

From `backend`:

```powershell
corepack pnpm db:generate
corepack pnpm db:deploy
corepack pnpm db:seed
corepack pnpm client:demo
```

`corepack pnpm client:demo` starts the local API with the mock identity configuration; do not separately start `pnpm start` or `pnpm start:dev` for this walkthrough.

Import `postman/Examinity-Modules-API.postman_collection.json` together with `postman/Examinity-Module-1.postman_environment.json`. Issue and sync both the Module 1 mock `SUPER_ADMIN` and the regular demo-user tokens, then run the Module 2 examination/syllabus flow to populate the M2 identifiers used below. If the Admin-QA source collection is unavailable, the builder produces a standalone Module 4 collection with `baseUrl=http://localhost:4000/api/v1`; set its `apiAccessToken` collection variable to the demo administrator access token before sending protected requests.

Module 4 routes are relative to `http://localhost:4000/api/v1` and require an authenticated administrator with the appropriate `question.*` permission.

## Demo-user authorization test

Use the regular demo user (`mockUserApiAccessToken`) to call a protected Question Bank route such as:

```text
GET /question-bank/questions
```

It must return `403 Forbidden`, because the regular demo user has no `question.*` permission. Use the mock `SUPER_ADMIN` token (`mockAdminApiAccessToken`) for the successful authoring, version, language, and search flow. This verifies both the permitted and denied access paths without assigning elevated permissions to the standard demo account.

## Implemented dependency flow

```text
Module 1 SUPER_ADMIN token + identity sync
  -> Module 2 active Exam + Exam Cycle + Syllabus Subject + Syllabus Topic
    -> create Question (DRAFT, version 1, primary language, classification)
      -> read / search / safe preview
      -> add or amend language variants
      -> validate and compare versions
      -> duplicate a draft or create a new draft version
      -> submit -> review queue -> reviewer decision -> approval -> publish or schedule
```

The create and update operations validate that the exam is active, the supplied cycle belongs to it, and the supplied subject/topic belongs to the same Module 2 examination hierarchy. M4 stores references only; it does not duplicate M2 taxonomy tables.

## Question Bank API flow

### 1. Create and read a draft question

Create a question with at least one language, a primary language that is present in the language array, and one or more valid M2 classifications. MCQ types require at least two options.

```text
POST                  /question-bank/questions
GET                   /question-bank/questions
GET                   /question-bank/questions/:questionId
GET                   /question-bank/questions/:questionId/preview
GET                   /question-bank/search
```

The preview intentionally removes the answer payload. General question reads are administrator APIs and remain permission protected.

### 2. Update, duplicate, and delete drafts

```text
PATCH                 /question-bank/questions/:questionId
POST                  /question-bank/questions/:questionId/duplicate
DELETE                /question-bank/questions/:questionId
GET                   /question-bank/questions/:questionId/usage
GET                   /question-bank/questions/:questionId/passage-children
```

`PATCH` requires `expected_row_version`; stale updates return a conflict rather than overwrite newer work. Delete is a soft-delete and is permitted only for a draft. Usage returns an empty stable collection until the later Question Usage submodule starts recording downstream references.

### 3. Versions

```text
GET                   /question-bank/questions/:questionId/versions
GET                   /question-bank/questions/:questionId/versions/:versionId
POST                  /question-bank/questions/:questionId/versions
GET                   /question-bank/questions/:questionId/versions/:versionId/diff
POST                  /question-bank/questions/:questionId/versions/:versionId/validate
GET                   /question-bank/questions/:questionId/versions/:versionId/authoring
```

A new version copies the selected source version (or the latest version when no source is supplied) into an independent draft. The validation endpoint returns a `valid` flag and actionable errors without changing lifecycle state.

### 4. Languages

```text
GET                   /question-bank/questions/:questionId/languages
POST                  /question-bank/questions/:questionId/languages
PATCH                 /question-bank/questions/:questionId/languages/:languageId
DELETE                /question-bank/questions/:questionId/languages/:languageId
POST                  /question-bank/questions/:questionId/languages/:languageId/validate
```

The default language cannot be deleted. These endpoints operate only on the latest editable draft version; published-version editing is prohibited by the service layer.

### 5. Lifecycle

```text
POST                  /question-bank/questions/:questionId/submit
POST                  /question-bank/questions/:questionId/retire
POST                  /question-bank/questions/:questionId/restore
```

`submit` requires a draft or changes-requested version with valid language content and at least one taxonomy classification. `retire` is allowed only for the active published version. `restore` returns an eligible retired version to `APPROVED`, from where it can be published again.

### 6. Review

The Review submodule records reviewer assignment and immutable review history. Its migration is named `20261204110000_create_question_bank_review`.

```text
GET                   /question-bank/review-queue
POST                  /question-bank/questions/:questionId/assign-reviewer
POST                  /question-bank/questions/:questionId/claim-review
POST                  /question-bank/questions/:questionId/reviews
GET                   /question-bank/questions/:questionId/reviews
POST                  /question-bank/questions/:questionId/request-changes
POST                  /question-bank/questions/:questionId/reject
```

Review flow:

```text
SUBMITTED
  -> assign or claim reviewer
  -> UNDER_REVIEW
  -> APPROVE_REVIEW (ready for the later Approval submodule)
     | REQUEST_CHANGES -> CHANGES_REQUESTED
     | REJECT          -> REJECTED
```

All review mutations require a `version_id`. `REQUEST_CHANGES` and `REJECT` require a non-empty comment. An assigned question can be decided only by that reviewer. Review APIs reject drafts; `submit` is responsible for moving a validated version to `SUBMITTED`.

### 7. Approval

```text
GET                   /question-bank/approval-queue
POST                  /question-bank/questions/:questionId/approve
POST                  /question-bank/questions/:questionId/return-for-changes
```

Only an `APPROVE_REVIEW` version enters the approval queue. The approver must be different from the question creator. Approval moves the version to `APPROVED`; return-for-changes moves it to `CHANGES_REQUESTED` and requires a comment.

### 8. Publication

```text
GET                   /question-bank/publication-queue
GET                   /question-bank/published
GET                   /question-bank/scheduled
GET                   /question-bank/retired
POST                  /question-bank/questions/:questionId/publish
POST                  /question-bank/questions/:questionId/schedule
POST                  /question-bank/questions/:questionId/cancel-schedule
POST                  /question-bank/questions/:questionId/unpublish
```

Only approved versions may be immediately published or scheduled. A question can have only one active scheduled or published publication. Cancelling a schedule or unpublishing returns the version to `APPROVED`. Unpublish requires a reason.

The publication scheduler promotes due scheduled publications to `PUBLISHED` every minute. Its state transition is idempotent, so failed scheduler cycles are retried safely.

### 9. Catalog

```text
GET                   /question-bank/question-types
GET                   /question-bank/difficulty-levels
GET                   /question-bank/cognitive-levels
GET                   /question-bank/source-types
GET|POST              /question-bank/tags
PATCH|DELETE          /question-bank/tags/:tagId
```

Tags are normalized case-insensitively. Deleting a tag deactivates it and preserves any historical mapping.

### 10. Question Bank configuration

```text
GET                   /question-bank/configuration
PATCH                 /question-bank/configuration
```

Configuration is controlled through `question.configure`. The supported keys cover languages, option limits, marks rules, duplicate detection, import limits, publication rules, review rules, and search settings.

### 11. Bulk imports

```text
GET                   /question-bank/imports/templates
POST|GET              /question-bank/imports
GET                   /question-bank/imports/:jobId
POST                  /question-bank/imports/:jobId/validate
GET                   /question-bank/imports/:jobId/errors
GET                   /question-bank/imports/:jobId/preview
POST                  /question-bank/imports/:jobId/confirm
POST                  /question-bank/imports/:jobId/retry
```

Import flow: create a job using an available M1 Media asset, format, and idempotency key → parse CSV, XLSX, or JSON into staging rows → validate → inspect preview/errors → confirm valid rows as drafts. The optional `rows` body remains available for trusted programmatic imports.

### 12. Analytics

```text
GET                   /question-bank/analytics/overview
GET                   /question-bank/analytics/dashboard
GET                   /question-bank/analytics/by-exam
GET                   /question-bank/analytics/by-subject
GET                   /question-bank/analytics/by-topic
GET                   /question-bank/analytics/by-type
GET                   /question-bank/analytics/by-difficulty
GET                   /question-bank/analytics/by-language
GET                   /question-bank/analytics/lifecycle
```

Analytics is read-only and requires `question.read`. It excludes soft-deleted questions. The exam, subject, topic, type, and difficulty reports count question versions; language reports count language variants; lifecycle reports count questions. Taxonomy reports return Module 2 identifiers because Question Bank stores references rather than copied taxonomy names.

### 13. Downstream question consumption

```text
GET                   /question-bank/published/questions/:questionId
GET                   /question-bank/published/questions/:questionId/versions/:versionId
POST                  /question-bank/published/questions/bulk-resolve
POST                  /question-bank/question-usages
```

These endpoints require `question.consume` and return answer configuration only to explicitly authorized downstream services. They preserve historical published and retired version resolution, and record downstream usage so referenced questions cannot be deleted.

## Integration, safety, and governance implementation

- `M2TaxonomyAdapter` validates active M2 exam, cycle, subject, and topic relationships before a question can be created or updated.
- `M1MediaAdapter` accepts only available M1 media assets. Question-version media references preserve placement, alternative text, and display order; referenced media cannot be deleted.
- `M1AuditAdapter` and `M3WorkflowAdapter` define the M1/M3 boundaries used by Question Bank. M3 persists `QUESTION_VERSION` external workflow references, reviewer assignment, and review decisions for Question Bank versions.
- Public Question Bank list, detail, version, and language responses redact answer data. `question.answer.read` is required for the authoring version route; `question.consume` is required for downstream published-version access.
- Creating a version of a published question establishes a new editable draft version while preserving the prior published version.
- Question usage registrations prevent deletion of a draft that is actively referenced by a downstream consumer.
- The `20261208150000_complete_question_bank_client_contract` migration adds working-version, retirement, publication-governance, media-reference, and usage-reference persistence.
- The `20261210090000_add_m3_external_workflows` migration adds the CMS-owned generic external-workflow records used by Question Bank review submission and decisions.

## Search and filtering

`GET /question-bank/questions` and `GET /question-bank/search` support page/limit plus keyword search across question code and structured stem text. Supported filters include status, type, difficulty, cognitive level, source type, year, exam/cycle/subject/topic/chapter, language, tags, creator, assigned reviewer, created/updated dates, and ascending/descending sorting by updated date, created date, or question code.

## Current Module 4 API inventory

| Area          | APIs |
| ------------- | ---: |
| Questions     |    9 |
| Search        |    1 |
| Versions      |    6 |
| Languages     |    5 |
| Lifecycle     |    3 |
| Review        |    7 |
| Approval      |    3 |
| Publication   |    8 |
| Catalog       |    8 |
| Configuration |    2 |
| Imports       |    9 |
| Analytics     |    9 |
| Consumers     |    4 |
| Total         |   74 |

## Postman variables

The Module 4 Postman object captures `questionId`, `questionVersionId`, `questionLanguageId`, and `questionRowVersion` from successful requests. It consumes these existing Module 2 variables:

```text
m2ExamId
m2CycleId
m2SyllabusSubjectId
m2SyllabusTopicId
```

Run its requests in folder order. If taxonomy values are absent, first create a complete active Module 2 examination and syllabus hierarchy. The approval endpoint enforces separation of duties: use a second authorised administrator token for approval instead of the creator/reviewer token.
