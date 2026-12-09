ALTER TABLE question_bank.questions
  ADD COLUMN IF NOT EXISTS current_published_version_id UUID,
  ADD COLUMN current_working_version_id UUID,
  ADD COLUMN retired_at TIMESTAMPTZ(6),
  ADD COLUMN retired_by UUID,
  ADD COLUMN retirement_reason TEXT;
CREATE INDEX questions_current_published_version_id_idx ON question_bank.questions(current_published_version_id);

ALTER TABLE question_bank.question_versions
  ADD COLUMN workflow_reference_id UUID,
  ADD COLUMN change_summary TEXT,
  ADD COLUMN submitted_at TIMESTAMPTZ(6),
  ADD COLUMN approved_at TIMESTAMPTZ(6),
  ADD COLUMN published_at TIMESTAMPTZ(6),
  ADD COLUMN checksum VARCHAR(128);

CREATE TABLE question_bank.question_media_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  media_asset_id UUID NOT NULL,
  placement VARCHAR(40) NOT NULL DEFAULT 'QUESTION',
  alternative_text TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(question_version_id, media_asset_id, placement)
);
CREATE INDEX question_bank_media_references_media_asset_id_idx ON question_bank.question_media_references(media_asset_id);

CREATE TABLE question_bank.question_usages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES question_bank.questions(id) ON DELETE RESTRICT,
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  consumer_module VARCHAR(80) NOT NULL,
  consumer_object_id VARCHAR(120) NOT NULL,
  consumer_object_type VARCHAR(120) NOT NULL,
  usage_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  first_referenced_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_referenced_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(question_version_id, consumer_module, consumer_object_id, consumer_object_type)
);
CREATE INDEX question_bank_usages_question_status_idx ON question_bank.question_usages(question_id, usage_status);
