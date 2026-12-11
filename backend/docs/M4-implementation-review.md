# M4 implementation review

Review basis: the supplied M4 functional requirements, developer implementation guidelines, and requirement-versus-architecture alignment report, compared with `src/question-bank`, the Prisma schema and migrations, and the existing backend test conventions.

## Traceability snapshot

| Requirement area | Implementation evidence | Review |
| --- | --- | --- |
| QBM ownership, relational records, and version history | `prisma/schema.prisma`, the five `create_question_bank` migrations, `questions`, and `versions` | Present in the codebase. M4 owns its schema and stores M2 references rather than taxonomy master records. |
| Question authoring, supported types, answer validation, languages, media, and classification | `questions/questions.service.ts`, `questions/dto/questions.dto.ts`, and the M1/M2 adapters | Partial. Core validation and persistence exist. The configured option limits are not applied, and additional type-specific edge cases still need requirement-level verification. |
| Search, filters, answer-key protection, preview, and reuse | `questions/questions.service.ts`, `search.controller.ts`, `consumers/consumers.service.ts` | Present in the implementation; M4-specific behavioral test coverage is still limited. |
| Version history and change comparison | `questions/versions.service.ts` | Present; no dedicated M4 tests currently exercise version creation, comparison, or answer redaction. |
| Review, approval, publication, scheduling, retirement, and restoration | `workflow/workflow.service.ts`, `publication-scheduler.service.ts`, and workflow controllers | Present as code paths. Workflow tests cover submission gating and self-approval only; publication and lifecycle paths remain unverified by M4 tests. |
| Bulk import and row validation | `imports/imports.service.ts` | Import rows now validate required question content, answer shapes, and M2/M1 references, and confirmation persists languages, classifications, tags, media, and the working-version pointer. Successful confirmation, retry, and rollback paths still need tests. |
| Tag catalogues, QBM configuration, and analytics | `catalog`, `configuration`, and `analytics` services | Present. Configuration-backed option limits, duplicate-detection settings, and publication settings are not consistently enforced by the question/workflow paths. |
| Shared identity, authorization, audit, media, taxonomy, and workflow boundaries | M4 controllers, `integrations`, shared platform services | The adapters and guards are wired. The alignment report requires M1–M3 contract verification before declaring integration complete; that verification is not established by unit tests alone. |

## Gaps to close before sign-off

1. Apply QBM configuration to option-count validation and publication policy, or remove settings that the application does not support.
2. Implement the configured exact/similarity duplicate detection behavior. The duplicate endpoint currently creates a copy; it does not detect or warn about duplicates.
3. Add successful-path tests for import confirmation (including nested content), versioning, answer redaction, M2/M1 adapters, review assignment/decisions, publication scheduling, and question lifecycle operations.
4. Verify the actual M1, M2, and M3 contracts and permissions against their owning modules, as required by the supplied alignment report.
5. Complete a numbered requirement-by-requirement acceptance pass with the client. This snapshot maps the major requirement areas and should not be treated as a client acceptance or full implementation sign-off.

## M4 tests added in this review

- Question answer validation: multiple-correct minimum, duplicate answer keys, unknown keys, and single-correct cardinality.
- Import validation: missing structured question content/classification and insufficient multiple-correct answers.
- Workflow validation: incomplete submissions do not start M3 workflow, and authors cannot approve their own questions.
