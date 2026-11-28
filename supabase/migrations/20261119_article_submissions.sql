-- Migration: Guest article submissions table
-- Date: 2026-11-19
--
-- WHAT THIS ADDS
--   * public.article_submissions — one row per guest article sent from
--     the "লেখা পাঠান" page (/submit-article). Previously there was no
--     way for a visitor to submit writing to the site.
--   * Public INSERT only, so any visitor can submit an article.
--   * SELECT / UPDATE / DELETE only for the logged-in admin
--     (authenticated role), so submissions are NOT publicly readable,
--     and the admin can change a submission's status
--     (pending -> approved -> published, or rejected).
--
-- HOW TO APPLY (one-time, ~30 seconds)
--   1. Open the Supabase Dashboard for this project -> SQL Editor.
--   2. Paste this file's contents and press Run.
--   3. After applying, send a test submission from /submit-article and
--      check it appears in Supabase -> Table Editor -> article_submissions.
-- NOTE: Committing this file alone does NOT apply it — it must be run in
-- the Supabase SQL Editor (or via `supabase db push` from a linked
-- project). Until it is applied, the submit form shows an honest error
-- instead of a fake success, so no submission is silently lost.

CREATE TABLE IF NOT EXISTS public.article_submissions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.article_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert on article_submissions" ON public.article_submissions;
CREATE POLICY "Allow public insert on article_submissions"
ON public.article_submissions FOR INSERT
TO public
WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated read on article_submissions" ON public.article_submissions;
CREATE POLICY "Allow authenticated read on article_submissions"
ON public.article_submissions FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Allow authenticated update on article_submissions" ON public.article_submissions;
CREATE POLICY "Allow authenticated update on article_submissions"
ON public.article_submissions FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated delete on article_submissions" ON public.article_submissions;
CREATE POLICY "Allow authenticated delete on article_submissions"
ON public.article_submissions FOR DELETE
TO authenticated
USING (true);
