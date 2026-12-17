/**
 * দোয়ার ভান্ডার — 120 verified duas.
 * Source of truth: src/data/duas.json (researched + verified content;
 * Arabic and references are used as-is, never re-worded).
 * The server copy server-data/duaData.js is generated from this JSON by
 * scripts/sync-dua-data.mjs (runs in `prebuild`), so the prerender
 * (api/og.js) can never drift from what the SPA shows.
 */
import duasJson from './duas.json';

export interface DuaFaq {
  q: string;
  a: string;
}

export interface Dua {
  slug: string;
  titleBn: string;
  category: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  sourceCollection: string;
  sourceNumber: string;
  /** Displayed exactly as stored — disputed gradings are NOT simplified. */
  sourceGrading: string;
  /** null = show no Hisnul Muslim number at all. */
  hisnulMuslimNo: number | null;
  whenToRead: string;
  fazilat: string | null;
  faqs: DuaFaq[];
}

export const DUAS: Dua[] = duasJson as Dua[];

export const DUA_CATEGORIES: string[] = [
  'প্রতিদিনের দোয়া',
  'সকাল-সন্ধ্যার জিকির',
  'নামাজ সংশ্লিষ্ট',
  'বিপদ ও কষ্ট',
  'বিশেষ রাত ও ফজিলত',
  'রমজান',
  'পরিবার ও জীবন',
];

export function getDuaBySlug(slug: string | null | undefined): Dua | undefined {
  if (!slug) return undefined;
  return DUAS.find((d) => d.slug === slug);
}

export function isDuaSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && DUAS.some((d) => d.slug === slug);
}

/** 2–3 related duas: same category first, then the next in the list order. */
export function getRelatedDuas(dua: Dua, count = 3): Dua[] {
  const sameCategory = DUAS.filter((d) => d.slug !== dua.slug && d.category === dua.category);
  const rest = DUAS.filter((d) => d.slug !== dua.slug && d.category !== dua.category);
  return [...sameCategory, ...rest].slice(0, count);
}
