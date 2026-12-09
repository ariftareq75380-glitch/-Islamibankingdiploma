/**
 * বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২ বিষয়ের সূচি + ডেলিভার্ড ১২ টপিকের
 * পূর্ণ কনটেন্ট। Source of truth: src/data/bisoyTopics.json (Day 1–12
 * delivered 2026-11-28 … 2026-12-09; 252 ayahs + 207 hadiths = 459
 * items; bank-error fixes per spec §5 already applied — see
 * ~/workspace/daily-bisoy-ayat-hadis/data-audit.md).
 * The server copy server-data/bisoyData.js is generated from this JSON by
 * scripts/sync-bisoy-data.mjs (runs in `prebuild`), so the prerender
 * (api/og.js) can never drift from what the SPA shows.
 *
 * Honesty rules (same as the dua library): grading strings are shown
 * exactly as stored — "দা'ঈফ" items keep an honest Da'if badge (user's
 * decision 9 Dec 2026); a null grading shows no badge (never guessed);
 * a null translation shows no translation line (R3); fabricated
 * narrations are dropped, not badged — Ibn Majah 65 (মওযূ) was removed
 * from the iman topic before publishing (see its fixesApplied note).
 */
import bisoyTopicsJson from './bisoyTopics.json';

export interface BisoyItem {
  kind: 'ayat' | 'hadith';
  /** null = Arabic not in the bank (kept as-is, never reconstructed). */
  arabic: string | null;
  /** null = translation not shown (R3: mismatch / OCR-garbled / empty). */
  translation: string | null;
  /** Book source line, as printed. */
  source: string;
  /** Verified (sunnah.com) reference; wins on number conflicts (R2). */
  verifiedSource: string | null;
  /** null = no verified grading — render with no grade badge. */
  grading: string | null;
  /** Why a translation/grade is missing, or which fix was applied. */
  note: string | null;
}

export interface BisoySubtopic {
  heading: string;
  items: BisoyItem[];
}

export interface BisoyTopic {
  day: number;
  slug: string;
  titleBn: string;
  searchTitle: string;
  deliveredDate: string;
  scheduledDate: string;
  ayatCount: number;
  hadithCount: number;
  /** Gold pull-quote hook: the topic's most striking line. */
  hook: string | null;
  subtopics: BisoySubtopic[];
  fixesApplied: string[];
}

export interface BisoyIndexEntry {
  n: number;
  title: string;
  /** null = not delivered yet (no page). */
  slug: string | null;
  delivered: boolean;
  scheduledDate: string;
}

const bisoyData = bisoyTopicsJson as { topics: BisoyTopic[]; index: BisoyIndexEntry[] };
export const BISOY_TOPICS: BisoyTopic[] = bisoyData.topics;
export const BISOY_INDEX: BisoyIndexEntry[] = bisoyData.index;

/** Total topics in the 532-topic bank (Day 532 = 2028-05-12). */
export const BISOY_TOTAL_TOPICS = 532;

export function getBisoyTopicBySlug(slug: string | null | undefined): BisoyTopic | undefined {
  if (!slug) return undefined;
  return BISOY_TOPICS.find((t) => t.slug === slug);
}

export function isBisoyTopicSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && BISOY_TOPICS.some((t) => t.slug === slug);
}

/** 2–3 related topics: the next delivered topics in delivery order. */
export function getRelatedBisoyTopics(topic: BisoyTopic, count = 3): BisoyTopic[] {
  const rest = BISOY_TOPICS.filter((t) => t.slug !== topic.slug);
  return rest.slice(0, count);
}
