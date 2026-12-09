# Module 4: Critical and Client-Facing Remaining Work

This register intentionally includes only items that still block a secure client integration or a required production workflow. It excludes testing work, which is scheduled separately.

## Critical before client consumption

1. M3 generic workflow contract

   - Current state: M3 workflows accept CMS revision IDs only.
   - Impact: Question Bank cannot initiate, assign, synchronize, retry, or reconcile an M3-owned workflow for a question version.
   - Why not fixed now: M4 cannot safely create a generic M3 workflow because the current M3 schema and service contract require a CMS revision foreign key. Creating a parallel M4 workflow would violate the Module 4 requirements.
   - Required work: M3 must expose a generic external-resource workflow contract. Connect `M3WorkflowAdapter` to it and persist the workflow reference on the question version.
   - Needed: an approved M3 contract and schema/service change supporting `resource_type`, `resource_id`, assignment, decisions, status synchronization, and retry/reconciliation.

2. Complete import parsing and validation

   - Current state: imports stage API-supplied rows; they do not yet parse uploaded CSV, XLSX, or JSON files.
   - Impact: bulk production onboarding is not ready.
   - Why not fixed now: the current M1 Media service validates and stores assets but does not expose an internal file-read contract for M4 import processing. The import payload contract also has not been finalized for CSV/XLSX field mapping.
   - Required work: parse each supported file format and validate content, answers, M2 taxonomy, tags, media, and duplicate candidates before creating draft questions.
   - Needed: approved import templates/column mapping, a secure M1 media read interface, and an agreed duplicate-resolution workflow.

3. Remaining question-type rules

   - Current state: baseline validation exists for MCQ, true/false, fill-blank, numerical, matching, and descriptive questions.
   - Impact: passage-based and complete assertion/reason questions should not yet be enabled for client authoring.
   - Why not fixed now: passage questions need an approved parent/child persistence model, publication compatibility rules, and client payload contract. Assertion/reason needs a finalized configurable option-set schema.
   - Required work: add the passage parent/child aggregate and the full assertion/reason answer schema validation.
   - Needed: approved JSON request examples, UI/editor behavior, and business rules for passage versioning and publication.

## Client-facing enhancements still pending

4. Full search and filter contract

   - Current state: search supports limited filters and question-code matching.
   - Why not fixed now: implementing full-text search and every documented filter needs agreed indexes, pagination/sort semantics, and query-performance targets against representative Question Bank data.
   - Required work: add full-text question-content search plus lifecycle, taxonomy, tag, source, date, reviewer, and sorting filters.
   - Needed: approved search contract, PostgreSQL index strategy, and expected result-ranking behavior.

5. Question configuration management

   - Current state: catalog values are read-only hard-coded defaults.
   - Why not fixed now: configuration management changes governance and validation behavior platform-wide; enabling admin edits without approved defaults, permission policy, and migration data can invalidate existing question records.
   - Required work: add controlled configuration APIs for question types, languages, rules, limits, and publication/review settings.
   - Needed: approved configuration ownership, seed values, change-control rules, and UI/API contract.

6. Tag filtering and import mapping

   - Current state: tags can be attached during authoring and are versioned with question data.
   - Why not fixed now: import row structure currently does not include a normalized tag representation, and the existing search contract does not yet define multi-tag AND/OR filter behavior.
   - Required work: add tag mapping during imports and `tagIds` filtering to question search.
   - Needed: import tag field format and approved multi-tag search semantics.

Do not represent M4 as fully production-complete until the **Critical before client consumption** section is resolved.
