ALTER TABLE question_bank.question_versions
  ADD COLUMN review_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN assigned_reviewer_id UUID;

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
