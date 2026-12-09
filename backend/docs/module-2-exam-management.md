# Module 2: Examination Management

This is the single reference for Module 2 implementation, API flow, and local QA. It replaces `module-2-api-testing.md` and `module-2-block-2-testing.md`.

## Scope

Module 2 manages examination taxonomy, examination masters, examination cycles, cycle-specific content, public examination data, and protected admin operations. The developer requirements define 116 Module 2 API routes. The project also provides an additional Excel QA export endpoint:

```text
GET /admin/exams/:examId/export.xlsx
```

All routes are relative to `http://localhost:4000/api/v1`.

## Local setup

Run from the backend root:

```powershell
pnpm db:generate
pnpm db:deploy
pnpm db:seed
pnpm client:demo
```

Import into Postman:

- `postman/Examinity-Admin-QA.postman_collection.json`
- `postman/Examinity-Module-1.postman_environment.json`

Run these folders first:

1. `00 - Local mock admin authentication`
2. `01 - Local mock user authentication`
3. `03 - Sync mock admin and QA user`
4. `14 - Module 2: Taxonomy, Examination Master & Cycles`

Run Module 2 folders in numeric order. Run `99 - Archive QA data` only after all tests have passed.

## Permissions

`pnpm db:seed` grants these Module 2 permissions to `SUPER_ADMIN`:

```text
exam.taxonomy.read/manage       exam.authority.manage
exam.catalogue.read/create/update/archive
exam.cycle.read/manage          exam.eligibility.read/manage
exam.pattern.manage             exam.syllabus.manage
exam.events.manage              exam.salary.manage
exam.cutoff.manage              exam.documents.manage
exam.faq.manage                 exam.import
exam.review                     exam.verify
exam.publish                    exam.unpublish
```

## Data dependency flow

```text
Category + group + authority + state
  -> examination master
    -> examination cycle
      -> overview, eligibility, pattern, syllabus, events
      -> selection process, salary, analysis, cutoffs
    -> documents, links, FAQs
      -> review, verification, publishing and imports
```

Create requests capture UUIDs in Postman environment variables. If an API reports that a value must be a UUID, run the preceding create/list request and verify that its captured variable is populated.

## Feature API flow

### 1. Taxonomy and authorities

Create a category, then a group under the category, select an existing state from the state master, and create an exam authority.

```text
GET|POST              /admin/exam-categories
GET|PATCH             /admin/exam-categories/:id
POST                  /admin/exam-categories/:id/archive
GET|POST              /admin/exam-groups
PATCH                 /admin/exam-groups/:id
POST                  /admin/exam-groups/:id/archive
GET                   /admin/states
GET|POST              /admin/exam-bodies
PATCH                 /admin/exam-bodies/:id
GET                   /public/exam-categories|exam-groups|states|exam-bodies
```

### 2. Examination master and catalogue

Create an exam using valid authority, category, group, and state IDs. Activate it before public tests. Use current `expected_version` when updating versioned records.

```text
GET|POST              /admin/exams
GET|PATCH             /admin/exams/:examId
POST                  /admin/exams/:examId/activate|deactivate|archive
GET|POST              /admin/exams/:examId/aliases
DELETE                /admin/exams/:examId/aliases/:aliasId
GET                   /public/exams
GET                   /public/exams/search
GET                   /public/exams/:slug
GET                   /public/exams/:examId/related
```

### 3. Cycles and overview

An examination cycle is the parent for year-specific Module 2 information.

```text
GET|POST              /admin/exams/:examId/cycles
GET|PATCH             /admin/exam-cycles/:cycleId
POST                  /admin/exam-cycles/:cycleId/archive
GET                   /public/exams/:examId/cycles
GET                   /public/exam-cycles/:cycleId
GET                   /admin/exam-cycles/:cycleId/overview
PUT                   /admin/exam-cycles/:cycleId/overview/draft
GET                   /public/exam-cycles/:cycleId/overview
```

### 4. Eligibility

Create eligibility profile → version → inputs → rules → validate → test public configuration/check. Do not persist raw date-of-birth or eligibility-check payloads.

```text
GET|POST              /admin/exam-cycles/:cycleId/eligibility
POST                  /admin/eligibility-profiles/:profileId/versions
GET                   /admin/eligibility-versions/:versionId
PUT                   /admin/eligibility-versions/:versionId/inputs
PUT                   /admin/eligibility-versions/:versionId/rules
POST                  /admin/eligibility-versions/:versionId/validate
GET                   /public/exam-cycles/:cycleId/eligibility
POST                  /public/exam-cycles/:cycleId/eligibility/check
```

### 5. Exam pattern

Create pattern version → stages → papers → update/reorder → validate. Published patterns must not be edited.

```text
GET                   /admin/exam-cycles/:cycleId/pattern
POST                  /admin/exam-cycles/:cycleId/pattern-versions
GET                   /admin/pattern-versions/:versionId
POST                  /admin/pattern-versions/:versionId/stages
PATCH|DELETE          /admin/exam-stages/:stageId
POST                  /admin/exam-stages/:stageId/papers
PATCH                 /admin/exam-papers/:paperId
PUT                   /admin/exam-patterns/:versionId/reorder
POST                  /admin/exam-patterns/:versionId/validate
GET                   /public/exam-cycles/:cycleId/pattern
```

### 6. Syllabus

Create syllabus → version → stage → paper → subject → topic/subtopic → validate → publish → public reads.

```text
GET|POST              /admin/exam-cycles/:cycleId/syllabus
POST                  /admin/syllabuses/:syllabusId/versions
GET                   /admin/syllabus-versions/:versionId
POST                  /admin/syllabus-versions/:versionId/stages
POST                  /admin/syllabus-stages/:stageId/papers
POST                  /admin/syllabus-papers/:paperId/subjects
POST                  /admin/syllabus-subjects/:subjectId/topics
PATCH                 /admin/syllabus-topics/:topicId
POST                  /admin/syllabus-topics/:topicId/children
POST                  /admin/syllabus-versions/:versionId/validate
POST                  /admin/syllabus-versions/:versionId/publish
GET                   /public/exam-cycles/:cycleId/syllabus
GET                   /public/syllabus-versions/:versionId
```

Published syllabus versions are immutable. Parent topics must be in the same hierarchy and cannot create a circular reference. English and Hindi translations use the same stable topic identity.

### 7. Events and selection process

```text
GET|POST              /admin/exam-cycles/:cycleId/events
PATCH                 /admin/exam-events/:eventId
POST                  /admin/exam-events/:eventId/revisions|cancel
GET                   /public/exam-cycles/:cycleId/events

GET|POST              /admin/exam-cycles/:cycleId/selection-process
POST                  /admin/selection-process/:versionId/stages
PATCH                 /admin/selection-stages/:stageId
GET                   /public/exam-cycles/:cycleId/selection-process
```

Use event revisions to retain prior official dates and the reason for a change.

### 8. Salary, analysis and cutoffs

```text
GET|POST              /admin/exam-cycles/:cycleId/salary
GET                   /public/exam-cycles/:cycleId/salary
GET|POST              /admin/exam-cycles/:cycleId/analysis
GET                   /public/exam-cycles/:cycleId/analysis
GET|POST              /admin/exam-cycles/:cycleId/cutoffs
GET                   /public/exam-cycles/:cycleId/cutoffs
```

Only verified information may be represented as official.

### 9. Documents, links and FAQs

```text
GET|POST              /admin/exams/:examId/documents
PATCH                 /admin/exam-documents/:documentId
GET                   /public/exams/:examId/documents
GET|POST              /admin/exams/:examId/links
PATCH                 /admin/exam-links/:linkId
GET                   /public/exams/:examId/links
GET|POST              /admin/exams/:examId/faqs
PATCH                 /admin/exam-faqs/:faqId
GET                   /public/exams/:examId/faqs
```

Documents require a title/type plus either an external URL or a media ID.

### 10. Publishing and imports

```text
POST                  /admin/exam-content/:contentId/submit-review
POST                  /admin/exam-content/:contentId/approve-review
POST                  /admin/exam-content/:contentId/verify
POST                  /admin/exam-content/:contentId/publish
POST                  /admin/exam-content/:contentId/unpublish
POST                  /admin/exam-content/:contentId/archive
GET                   /admin/publishing/queue
POST                  /admin/exam-imports
GET                   /admin/exam-imports/:jobId
GET                   /admin/exam-imports/:jobId/errors
POST                  /admin/exam-imports/:jobId/commit
```

Import flow: create → inspect status/errors → commit. A committed import cannot be committed again.

## QA artifacts

- `postman/Examinity-Admin-QA.postman_collection.json`: executable Module 2 QA collection.
- `docs/Examinity-M2-API-Inventory.xlsx`: API inventory exported from the collection.
- `scripts/build-admin-qa-postman.mjs`: collection generator.
- `scripts/build-module-2-api-inventory.mjs`: Excel inventory generator.

Regenerate after API changes:

```powershell
pnpm postman:admin:build
node scripts/build-module-2-api-inventory.mjs
```

## Common errors

| Error                               | What to do                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `validation_error`                  | Check required JSON fields and unresolved Postman variables.                 |
| `m2_version_or_uniqueness_conflict` | Use a fresh QA name/slug/code or send the latest `expected_version`.         |
| `403`                               | Run `pnpm db:seed` and obtain a new mock SUPER_ADMIN token.                  |
| `404`                               | Check IDs, archive status, publication state, and resource dependency order. |
| `syllabus_version_immutable`        | Create a new draft version rather than editing a published version.          |
| `import_already_committed`          | Do not commit the same import job twice.                                     |
