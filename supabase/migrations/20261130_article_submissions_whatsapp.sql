-- Migration: WhatsApp number + profession on guest article submissions
-- Date: 2026-11-30
--
-- WHAT THIS ADDS
--   * public.article_submissions.whatsapp (TEXT, nullable) — the writer's
--     WhatsApp number from the "লেখা পাঠান" form (/submit-article), so the
--     admin can message the writer when their article is published.
--   * public.article_submissions.profession (TEXT, nullable) — the writer's
--     profession, also from the form.
--   * Both are optional: writers may leave them blank. They are shown ONLY
--     in the admin panel "জমা লেখা" inbox, never on the public site.
--
-- HOW TO APPLY (one-time, ~10 seconds) — RUN THIS FIRST
--   1. Open the Supabase Dashboard for this project -> SQL Editor.
--   2. Paste this file's contents and press Run.
--   3. Tell Muse it is done — only then will the form code be pushed.
--      (The new form sends both values on every insert, so pushing the
--      code BEFORE these columns exist would break all submissions.)

ALTER TABLE public.article_submissions
ADD COLUMN IF NOT EXISTS whatsapp TEXT;

ALTER TABLE public.article_submissions
ADD COLUMN IF NOT EXISTS profession TEXT;
