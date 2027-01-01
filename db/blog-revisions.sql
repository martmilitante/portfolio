-- Additive, admin-run migration. Existing posts and the public view stay unchanged.
CREATE TABLE IF NOT EXISTS public.portfolio_blog_revisions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id bigint NOT NULL REFERENCES public.portfolio_blog_posts(id) ON DELETE RESTRICT,
  previous_content jsonb NOT NULL CHECK (jsonb_typeof(previous_content) = 'object' AND NOT (previous_content ? 'slug')),
  action text NOT NULL CHECK (action IN ('edit', 'restore')),
  restored_revision_id bigint REFERENCES public.portfolio_blog_revisions(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((action = 'restore') = (restored_revision_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS blog_revisions_post_order
  ON public.portfolio_blog_revisions (post_id, id DESC);
REVOKE ALL ON public.portfolio_blog_revisions FROM PUBLIC;
-- Grant only SELECT, INSERT on this table to the dedicated CMS author (not the web reader).
