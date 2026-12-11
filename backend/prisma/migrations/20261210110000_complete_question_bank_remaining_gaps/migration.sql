ALTER TABLE question_bank.question_versions ADD COLUMN passage_parent_version_id UUID REFERENCES question_bank.question_versions(id) ON DELETE RESTRICT;
CREATE INDEX question_versions_passage_parent_idx ON question_bank.question_versions(passage_parent_version_id);
ALTER TABLE question_bank.import_staging_records ADD COLUMN duplicate_of_question_id UUID, ADD COLUMN duplicate_disposition VARCHAR(30);
