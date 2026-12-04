# Module 4: Question Bank Management

This document covers the implemented first slice of Module 4: question authoring, draft versions, language variants, protected previews, search, and question review. Lifecycle submission, approval, publication, catalogue, imports, analytics, and downstream-consumer APIs remain separate Module 4 work.

## Setup

From `backend`:

```powershell
corepack pnpm db:generate
corepack pnpm db:deploy
corepack pnpm db:seed
corepack pnpm client:demo
```

`corepack pnpm client:demo` starts the local API with the mock identity configuration; do not separately start `pnpm start` or `pnpm start:dev` for this walkthrough.

Import `postman/Examinity-Modules-API.postman_collection.json` together with `postman/Examinity-Module-1.postman_environment.json`. Issue and sync both the Module 1 mock `SUPER_ADMIN` and the regular demo-user tokens, then run the Module 2 examination/syllabus flow to populate the M2 identifiers used below.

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
      -> submit (next lifecycle slice) -> review queue -> reviewer decision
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
```

`PATCH` requires `expected_row_version`; stale updates return a conflict rather than overwrite newer work. Delete is a soft-delete and is permitted only for a draft. Usage returns an empty stable collection until the later Question Usage submodule starts recording downstream references.

### 3. Versions

```text
GET                   /question-bank/questions/:questionId/versions
GET                   /question-bank/questions/:questionId/versions/:versionId
POST                  /question-bank/questions/:questionId/versions
GET                   /question-bank/questions/:questionId/versions/:versionId/diff
POST                  /question-bank/questions/:questionId/versions/:versionId/validate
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

### 5. Review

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

All review mutations require a `version_id`. `REQUEST_CHANGES` and `REJECT` require a non-empty comment. An assigned question can be decided only by that reviewer. The review APIs deliberately reject drafts: the upcoming lifecycle submission endpoint is responsible for moving a validated draft to `SUBMITTED`.

## Current first-slice API inventory

| Area      | APIs |
| --------- | ---: |
| Questions |    8 |
| Search    |    1 |
| Versions  |    5 |
| Languages |    5 |
| Review    |    7 |
| Total     |   26 |

## Postman variables

The Module 4 Postman object captures `questionId`, `questionVersionId`, `questionLanguageId`, and `questionRowVersion` from successful requests. It consumes these existing Module 2 variables:

```text
m2ExamId
m2CycleId
m2SyllabusSubjectId
m2SyllabusTopicId
```

Run its requests in folder order. If taxonomy values are absent, first create a complete active Module 2 examination and syllabus hierarchy.
