CREATE TABLE cms.cms_content_categories (
  content_item_id UUID NOT NULL REFERENCES cms.cms_content_items(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES cms.cms_categories(id),
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (content_item_id, category_id)
);
CREATE INDEX cms_content_categories_category_id_idx ON cms.cms_content_categories(category_id);
CREATE UNIQUE INDEX cms_content_categories_one_primary_idx ON cms.cms_content_categories(content_item_id) WHERE is_primary;

CREATE TABLE cms.cms_content_tags (
  content_item_id UUID NOT NULL REFERENCES cms.cms_content_items(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES cms.cms_tags(id),
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (content_item_id, tag_id)
);
CREATE INDEX cms_content_tags_tag_id_idx ON cms.cms_content_tags(tag_id);

CREATE TABLE cms.cms_content_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_revision_id UUID NOT NULL REFERENCES cms.cms_content_revisions(id) ON DELETE CASCADE,
  source_name VARCHAR(255) NOT NULL,
  source_url TEXT,
  source_date DATE,
  accessed_at TIMESTAMPTZ(6),
  reference_notes TEXT,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX cms_content_sources_revision_id_idx ON cms.cms_content_sources(content_revision_id);
