CREATE TABLE cms.cms_external_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type VARCHAR(80) NOT NULL,
  resource_id UUID NOT NULL,
  workflow_type VARCHAR(80) NOT NULL,
  state VARCHAR(40) NOT NULL,
  assigned_to_user_id UUID,
  submitted_by_user_id UUID NOT NULL,
  submitted_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(resource_type, resource_id)
);
CREATE INDEX cms_external_workflows_state_assignee_idx ON cms.cms_external_workflows(state, assigned_to_user_id);
