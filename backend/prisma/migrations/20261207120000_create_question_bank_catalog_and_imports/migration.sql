CREATE TABLE question_bank.tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(150) NOT NULL,
  normalized_name VARCHAR(150) NOT NULL UNIQUE, description TEXT, active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL, created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX question_bank_tags_active_name_idx ON question_bank.tags(active, name);
CREATE TABLE question_bank.question_tag_mappings (
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  tag_id UUID NOT NULL REFERENCES question_bank.tags(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(question_version_id, tag_id)
);
CREATE INDEX question_bank_question_tag_mappings_tag_id_idx ON question_bank.question_tag_mappings(tag_id);
CREATE TABLE question_bank.import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), file_media_id UUID NOT NULL, file_name VARCHAR(255) NOT NULL,
  import_format VARCHAR(20) NOT NULL, idempotency_key VARCHAR(150) NOT NULL UNIQUE,
  status VARCHAR(40) NOT NULL DEFAULT 'UPLOADED', total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0, invalid_rows INTEGER NOT NULL DEFAULT 0,
  duplicate_rows INTEGER NOT NULL DEFAULT 0, created_questions INTEGER NOT NULL DEFAULT 0,
  initiated_by UUID NOT NULL, started_at TIMESTAMPTZ(6), completed_at TIMESTAMPTZ(6),
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX question_bank_import_jobs_status_created_at_idx ON question_bank.import_jobs(status, created_at);
CREATE TABLE question_bank.import_staging_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), import_job_id UUID NOT NULL REFERENCES question_bank.import_jobs(id) ON DELETE RESTRICT,
  row_number INTEGER NOT NULL, raw_data JSONB NOT NULL, normalized_data JSONB,
  validation_status VARCHAR(30) NOT NULL DEFAULT 'PENDING', errors_json JSONB,
  created_question_id UUID, created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(import_job_id, row_number)
);
CREATE INDEX question_bank_import_staging_records_job_status_idx ON question_bank.import_staging_records(import_job_id, validation_status);
