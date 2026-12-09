// Regenerates server-data/namesData.js from src/data/islamicNames.json (the single
// source of truth for the Islamic names library, also imported by
// src/data/islamicNames.ts).
// Runs automatically as `prebuild` before `bun run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-names-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const names = JSON.parse(readFileSync(join(root, 'src/data/islamicNames.json'), 'utf8'));

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/islamicNames.json (also imported by
// src/data/islamicNames.ts). Regenerate with:
//   node scripts/sync-names-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a JSON import, which Vercel's runtime rejects.
// NOTE: meanings are stored exactly as verified — never invent a meaning
// or an Arabic spelling. A name whose meaning/Arabic could not be
// verified is left out of the JSON entirely; source is null when no
// source is known (the UI/SEO simply omit the source line).
export const islamicNames = ${JSON.stringify(names, null, 2)};

export const LETTER_SLUG_MAP = {
  'অ': 'a', 'আ': 'aa', 'ই': 'i', 'ঈ': 'ii', 'উ': 'u', 'ঊ': 'uu',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'চ': 'ch', 'ছ': 'chh',
  'জ': 'j', 'ঝ': 'jh', 'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh',
  'ত': 'ta', 'থ': 'tha', 'দ': 'da', 'ধ': 'dha', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'y', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'স': 's', 'হ': 'h',
};

export const LETTER_ORDER = Object.keys(LETTER_SLUG_MAP);

export function genderLabel(gender) {
  return gender === 'chele' ? 'ছেলেদের' : gender === 'meye' ? 'মেয়েদের' : '';
}

export function letterPageTitle(gender, letter) {
  return \`\${letter} দিয়ে \${genderLabel(gender)} ইসলামিক নাম\`;
}

export function getNamesByGender(gender) {
  return islamicNames.filter((n) => n.gender === gender);
}

export function getNamesByGenderLetter(gender, letterSlug) {
  return islamicNames.filter((n) => n.gender === gender && n.letterSlug === letterSlug);
}

/** Every (gender, letter) pair that actually has names — the letter pages. */
export function getLetterPages() {
  const seen = new Map();
  for (const n of islamicNames) {
    const key = \`\${n.gender}/\${n.letterSlug}\`;
    if (!seen.has(key)) {
      seen.set(key, { gender: n.gender, letter: n.letter, letterSlug: n.letterSlug, count: 0 });
    }
    seen.get(key).count += 1;
  }
  const order = (p) => LETTER_ORDER.indexOf(p.letter);
  return [...seen.values()].sort((a, b) =>
    a.gender === b.gender ? order(a) - order(b) : a.gender === 'chele' ? -1 : 1,
  );
}

export function isLetterPage(gender, letterSlug) {
  return (
    (gender === 'chele' || gender === 'meye') &&
    typeof letterSlug === 'string' &&
    islamicNames.some((n) => n.gender === gender && n.letterSlug === letterSlug)
  );
}
`;

writeFileSync(join(root, 'server-data/namesData.js'), out, 'utf8');
console.log(`server-data/namesData.js regenerated (${names.length} names).`);
