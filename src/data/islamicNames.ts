/**
 * ইসলামিক নাম — ২০০টি যাচাই করা নাম (১০০ ছেলে + ১০০ মেয়ে)।
 * Source of truth: src/data/islamicNames.json (verified content; Arabic
 * and meanings are used as-is, never re-worded).
 * The server copy server-data/namesData.js is generated from this JSON by
 * scripts/sync-names-data.mjs (runs in `prebuild`), so the prerender
 * (api/og.js) can never drift from what the SPA shows.
 * Meanings are standard Arabic-dictionary / widely attested name-book
 * meanings. A name whose meaning or Arabic spelling could not be
 * verified was left out entirely; `source` is null when no source is
 * known — the UI simply omits the source line instead of guessing.
 */
import namesJson from './islamicNames.json';

export type NameGender = 'chele' | 'meye';

export interface IslamicName {
  slug: string;
  nameBn: string;
  arabic: string;
  meaning: string;
  gender: NameGender;
  /** First Bengali letter of nameBn, e.g. 'অ'. */
  letter: string;
  /** Roman slug for the letter, e.g. 'a' for 'অ', 'aa' for 'আ'. */
  letterSlug: string;
  /** Where the name is known from, e.g. 'কুরআনে আছে', 'সাহাবীর নাম'. Null = omit. */
  source: string | null;
}

export const ISLAMIC_NAMES: IslamicName[] = namesJson as IslamicName[];

export const LETTER_SLUG_MAP: Record<string, string> = {
  'অ': 'a', 'আ': 'aa', 'ই': 'i', 'ঈ': 'ii', 'উ': 'u', 'ঊ': 'uu',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'চ': 'ch', 'ছ': 'chh',
  'জ': 'j', 'ঝ': 'jh', 'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh',
  'ত': 'ta', 'থ': 'tha', 'দ': 'da', 'ধ': 'dha', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'y', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'স': 's', 'হ': 'h',
};

export const LETTER_ORDER: string[] = Object.keys(LETTER_SLUG_MAP);

export function getNamesByGender(gender: NameGender): IslamicName[] {
  return ISLAMIC_NAMES.filter((n) => n.gender === gender);
}

export function getNamesByGenderLetter(gender: NameGender, letterSlug: string): IslamicName[] {
  return ISLAMIC_NAMES.filter((n) => n.gender === gender && n.letterSlug === letterSlug);
}

export interface LetterPage {
  gender: NameGender;
  letter: string;
  letterSlug: string;
  count: number;
}

/** Every (gender, letter) pair that actually has names — the letter pages. */
export function getLetterPages(): LetterPage[] {
  const seen = new Map<string, LetterPage>();
  for (const n of ISLAMIC_NAMES) {
    const key = `${n.gender}/${n.letterSlug}`;
    if (!seen.has(key)) {
      seen.set(key, { gender: n.gender, letter: n.letter, letterSlug: n.letterSlug, count: 0 });
    }
    seen.get(key)!.count += 1;
  }
  const order = (p: LetterPage) => LETTER_ORDER.indexOf(p.letter);
  return [...seen.values()].sort((a, b) =>
    a.gender === b.gender ? order(a) - order(b) : a.gender === 'chele' ? -1 : 1,
  );
}

export function isLetterPage(gender: string | null | undefined, letterSlug: string | null | undefined): boolean {
  return (
    (gender === 'chele' || gender === 'meye') &&
    typeof letterSlug === 'string' &&
    ISLAMIC_NAMES.some((n) => n.gender === gender && n.letterSlug === letterSlug)
  );
}

// Route resolution + SEO helpers live in the generated slim
// src/data/routeMeta.ts (so App.tsx need not import this full data
// module); re-exported here for the names page.
export {
  genderLabel,
  letterPageTitle,
  resolveNamesRoute,
  namesRouteTitle,
  namesRouteDescription,
  namesRouteCanonicalPath,
  type NamesRoute,
} from './routeMeta';
