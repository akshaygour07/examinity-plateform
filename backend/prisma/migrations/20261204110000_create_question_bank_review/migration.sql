ALTER TABLE question_bank.question_versions
  ADD COLUMN review_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN approval_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN assigned_reviewer_id UUID;

ALTER TABLE question_bank.questions
  ADD COLUMN current_published_version_id UUID;

CREATE INDEX question_versions_review_queue_idx
  ON question_bank.question_versions(status, review_status, assigned_reviewer_id, updated_at DESC);

CREATE TABLE question_bank.question_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  reviewer_user_id UUID NOT NULL,
  decision VARCHAR(30) NOT NULL,
  comments TEXT,
  reviewed_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX question_reviews_version_reviewed_at_idx
  ON question_bank.question_reviews(question_version_id, reviewed_at DESC);
CREATE INDEX question_reviews_reviewer_reviewed_at_idx
  ON question_bank.question_reviews(reviewer_user_id, reviewed_at DESC);

CREATE TABLE question_bank.question_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  approver_user_id UUID NOT NULL,
  decision VARCHAR(30) NOT NULL,
  comments TEXT,
  decided_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX question_approvals_version_decided_at_idx
  ON question_bank.question_approvals(question_version_id, decided_at DESC);
CREATE INDEX question_approvals_approver_decided_at_idx
  ON question_bank.question_approvals(approver_user_id, decided_at DESC);

CREATE TABLE question_bank.question_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES question_bank.questions(id) ON DELETE RESTRICT,
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  publication_status VARCHAR(30) NOT NULL,
  published_by_user_id UUID,
  published_at TIMESTAMPTZ(6),
  scheduled_at TIMESTAMPTZ(6),
  cancelled_at TIMESTAMPTZ(6),
  cancellation_reason TEXT,
  retired_at TIMESTAMPTZ(6),
  retirement_reason TEXT,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX question_publications_status_scheduled_idx
  ON question_bank.question_publications(publication_status, scheduled_at);
CREATE INDEX question_publications_question_published_idx
  ON question_bank.question_publications(question_id, published_at DESC);
CREATE UNIQUE INDEX question_publications_one_active_idx
  ON question_bank.question_publications(question_id)
  WHERE publication_status IN ('SCHEDULED', 'PUBLISHED');
