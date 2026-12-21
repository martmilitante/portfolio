CREATE TABLE IF NOT EXISTS portfolio_blog_posts (
  id bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  slug text PRIMARY KEY CHECK (char_length(slug) <= 100 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND NOT (content ? 'slug')),
  published_at timestamptz
);

CREATE INDEX IF NOT EXISTS blog_published_order
  ON portfolio_blog_posts (published_at DESC, id)
  WHERE published_at IS NOT NULL;

-- Views contain published content only. Production readers need SELECT on these views, not table access.
CREATE OR REPLACE VIEW portfolio_published_blog_posts AS
  SELECT id, slug, content, published_at FROM portfolio_blog_posts
  WHERE published_at <= now();

REVOKE ALL ON portfolio_blog_posts, portfolio_published_blog_posts FROM PUBLIC;
