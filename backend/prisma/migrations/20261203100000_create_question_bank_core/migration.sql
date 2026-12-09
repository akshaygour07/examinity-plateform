CREATE SCHEMA IF NOT EXISTS question_bank;
CREATE SEQUENCE question_bank.question_code_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE question_bank.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_code VARCHAR(40) NOT NULL UNIQUE,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  created_by UUID NOT NULL,
  updated_by UUID NOT NULL,
  row_version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ(6),
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX questions_status_updated_at_idx ON question_bank.questions(status, updated_at);
CREATE INDEX questions_created_by_created_at_idx ON question_bank.questions(created_by, created_at);

CREATE TABLE question_bank.question_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES question_bank.questions(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  question_type VARCHAR(50) NOT NULL,
  default_language VARCHAR(20) NOT NULL,
  difficulty VARCHAR(30) NOT NULL,
  cognitive_level VARCHAR(40),
  source_type VARCHAR(40) NOT NULL,
  source_reference TEXT,
  question_year INTEGER,
  default_marks NUMERIC(8,2) NOT NULL DEFAULT 1 CHECK (default_marks >= 0),
  default_negative_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (default_negative_marks >= 0),
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  created_by UUID NOT NULL,
  updated_by UUID NOT NULL,
  row_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(question_id, version_number)
);
CREATE INDEX question_versions_status_updated_at_idx ON question_bank.question_versions(status, updated_at);
CREATE INDEX question_versions_type_status_idx ON question_bank.question_versions(question_type, status);
CREATE INDEX question_versions_difficulty_status_idx ON question_bank.question_versions(difficulty, status);

CREATE TABLE question_bank.question_languages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  language_code VARCHAR(20) NOT NULL,
  stem JSONB NOT NULL,
  options JSONB,
  answer JSONB,
  explanation JSONB,
  solution JSONB,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(question_version_id, language_code)
);
CREATE INDEX question_languages_language_code_idx ON question_bank.question_languages(language_code);

CREATE TABLE question_bank.question_classifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_version_id UUID NOT NULL REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT,
  exam_id UUID NOT NULL,
  exam_cycle_id UUID,
  subject_id UUID NOT NULL,
  topic_id UUID NOT NULL,
  chapter_id UUID,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX question_classifications_exam_id_idx ON question_bank.question_classifications(exam_id);
CREATE INDEX question_classifications_subject_id_idx ON question_bank.question_classifications(subject_id);
CREATE INDEX question_classifications_topic_id_idx ON question_bank.question_classifications(topic_id);
CREATE UNIQUE INDEX question_classifications_one_primary_idx
  ON question_bank.question_classifications(question_version_id) WHERE is_primary;
