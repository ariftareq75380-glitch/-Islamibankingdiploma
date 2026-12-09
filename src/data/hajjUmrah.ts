/**
 * হজ্জ ও ওমরাহ গাইড — /hajj-umrah hub + /hajj-umrah/:slug step pages.
 * Source of truth: src/data/hajjUmrah.json (verified content; Arabic,
 * references and gradings are used as-is, never re-worded).
 * The server copy server-data/hajjData.js is generated from this JSON by
 * scripts/sync-hajj-data.mjs (runs in `prebuild`), so the prerender
 * (api/og.js) can never drift from what the SPA shows.
 *
 * Rules kept here, same as the dua/names libraries:
 * - No invented dalil: every Quran/Hadith reference carries the exact
 *   surah/ayah or collection+number as verified; an unverified
 *   reference is omitted, never guessed.
 * - No invented figures: package prices change yearly, so the hub says
 *   "পরিবর্তনশীল" with the year and points to licensed agencies — no
 *   price figure appears anywhere in this file.
 * - Hajj 2027 dates are Umm al-Qura estimates (14–19 May 2027),
 *   always labelled "সম্ভাব্য" — the Saudi Supreme Court confirms the
 *   dates by moon sighting.
 * - Dua content is NOT duplicated: steps link to /dua/<slug> where the
 *   dua exists in the library (e.g. সফরের দোয়া); rite-specific dhikr
 *   (তালবিয়া, আরাফাতের দোয়া) is part of the step itself.
 */
import hajjJson from './hajjUmrah.json';

export interface HajjFaq {
  q: string;
  a: string;
}

export interface HajjArabicBlock {
  label: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  source: string;
}

export interface HajjReference {
  /** Empty string = no Arabic excerpt (hadith paraphrase). */
  arabic: string;
  translation: string;
  source: string;
}

export interface HajjDuaLink {
  label: string;
  slug: string;
}

export interface HajjStep {
  slug: string;
  stepNo: number;
  shortTitle: string;
  titleBn: string;
  /** When this step happens, e.g. "৯ জিলহজ্জ" / "মিকাত থেকে". */
  day: string;
  intro: string;
  /** What to do, in order. */
  steps: string[];
  arabicBlock: HajjArabicBlock | null;
  references: HajjReference[];
  duaLinks: HajjDuaLink[];
  items: string[];
  mistakes: string[];
  faqs: HajjFaq[];
}

export interface HajjType {
  name: string;
  desc: string;
}

export interface HajjHub {
  intro: string;
  hajjTypes: HajjType[];
  dates2027: string;
  costNote: string;
  documents: string[];
  packing: string[];
  mistakes: string[];
  faqs: HajjFaq[];
}

const data = hajjJson as unknown as { hub: HajjHub; steps: HajjStep[] };

export const HAJJ_HUB: HajjHub = data.hub;
export const HAJJ_STEPS: HajjStep[] = data.steps;

export function getHajjStepBySlug(slug: string | null | undefined): HajjStep | undefined {
  if (!slug) return undefined;
  return HAJJ_STEPS.find((s) => s.slug === slug);
}

export function isHajjStepSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && HAJJ_STEPS.some((s) => s.slug === slug);
}

export function getPrevHajjStep(step: HajjStep): HajjStep | null {
  return step.stepNo > 1 ? HAJJ_STEPS[step.stepNo - 2] ?? null : null;
}

export function getNextHajjStep(step: HajjStep): HajjStep | null {
  return step.stepNo < HAJJ_STEPS.length ? HAJJ_STEPS[step.stepNo] ?? null : null;
}

export const HAJJ_HUB_TITLE = 'হজ্জ ও ওমরাহ গাইড | ধাপে ধাপে হজ্জের নিয়ম, দোয়া ও প্রয়োজনীয় তথ্য';
export const HAJJ_HUB_DESCRIPTION =
  'হজ্জ ও ওমরাহর ধাপে ধাপে গাইড — ইহরাম, তাওয়াফ, সাঈ, মিনা, আরাফাত, মুজদালিফা, জামারাত, কুরবানি ও বিদায়ী তাওয়াফ; প্রয়োজনীয় কাগজপত্র, প্যাকিং তালিকা, সাধারণ ভুল ও প্রশ্নোত্তরসহ। হজ্জ ২০২৭ সম্ভাব্য ১৪–১৯ মে।';

export function hajjStepTitle(step: HajjStep): string {
  return `${step.titleBn} | হজ্জ ও ওমরাহ গাইড`;
}

export function hajjStepDescription(step: HajjStep): string {
  return `${step.titleBn} — ${step.intro}`;
}

export function hajjStepCanonicalPath(step: HajjStep): string {
  return `/hajj-umrah/${step.slug}`;
}
