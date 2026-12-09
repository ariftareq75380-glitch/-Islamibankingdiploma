/**
 * ইসলামিক নাম — ১২০টি যাচাই করা নাম (৬০ ছেলে + ৬০ মেয়ে)।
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

export function genderLabel(gender: NameGender): string {
  return gender === 'chele' ? 'ছেলেদের' : 'মেয়েদের';
}

export function letterPageTitle(gender: NameGender, letter: string): string {
  return `${letter} দিয়ে ${genderLabel(gender)} ইসলামিক নাম`;
}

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

export type NamesRoute =
  | { kind: 'hub' }
  | { kind: 'gender'; gender: NameGender }
  | { kind: 'letter'; gender: NameGender; letterSlug: string; letter: string }
  | null;

/**
 * Resolve the sub-path after /islamic-names ('', 'chele', 'meye',
 * 'chele/aa', 'meye/i', ...). Returns null for anything invalid —
 * the router turns that into a real 404, never the hub.
 */
export function resolveNamesRoute(subpath: string | null | undefined): NamesRoute {
  const clean = (subpath || '').replace(/^\/+|\/+$/g, '');
  if (!clean) return { kind: 'hub' };
  const parts = clean.split('/');
  if (parts.length === 1 && (parts[0] === 'chele' || parts[0] === 'meye')) {
    return { kind: 'gender', gender: parts[0] };
  }
  if (parts.length === 2 && (parts[0] === 'chele' || parts[0] === 'meye')) {
    const gender = parts[0] as NameGender;
    const letterSlug = parts[1];
    if (isLetterPage(gender, letterSlug)) {
      const letter = getNamesByGenderLetter(gender, letterSlug)[0].letter;
      return { kind: 'letter', gender, letterSlug, letter };
    }
  }
  return null;
}

export function namesRouteTitle(route: Exclude<NamesRoute, null>): string {
  if (route.kind === 'hub') return 'ইসলামিক নাম | ছেলে ও মেয়েদের অর্থসহ ইসলামিক নামের তালিকা';
  if (route.kind === 'gender') return `${genderLabel(route.gender)} ইসলামিক নাম | অর্থসহ`;
  return `${letterPageTitle(route.gender, route.letter)} | অর্থসহ`;
}

export function namesRouteDescription(route: Exclude<NamesRoute, null>): string {
  if (route.kind === 'hub') {
    return `ছেলে ও মেয়েদের ${ISLAMIC_NAMES.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ। অক্ষর ধরে বা খুঁজে পছন্দের নাম বের করুন।`;
  }
  if (route.kind === 'gender') {
    const n = getNamesByGender(route.gender).length;
    return `${genderLabel(route.gender)} ${n}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ।`;
  }
  const names = getNamesByGenderLetter(route.gender, route.letterSlug);
  const sample = names.slice(0, 3).map((n) => n.nameBn).join(', ');
  return `${letterPageTitle(route.gender, route.letter)} — ${names.length}টি যাচাই করা নাম: ${sample}সহ আরও অনেক — বাংলা নাম, আরবি ও অর্থসহ।`;
}

export function namesRouteCanonicalPath(route: Exclude<NamesRoute, null>): string {
  if (route.kind === 'hub') return '/islamic-names';
  if (route.kind === 'gender') return `/islamic-names/${route.gender}`;
  return `/islamic-names/${route.gender}/${route.letterSlug}`;
}
