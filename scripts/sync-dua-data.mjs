// Regenerates server-data/duaData.js from src/data/duas.json (the single source of
// truth for the Dua library, also imported by src/data/duas.ts).
// Runs automatically as `prebuild` before `bun run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-dua-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const duas = JSON.parse(readFileSync(join(root, 'src/data/duas.json'), 'utf8'));

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/duas.json (also imported by
// src/data/duas.ts). Regenerate with:
//   node scripts/sync-dua-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a JSON import, which Vercel's runtime rejects.
// NOTE: grading strings are displayed exactly as stored — disputed
// gradings (e.g. barite-dhokar-dua, chad-dekhar-dua, bajare-dhokar-dua)
// must never be simplified to "সহিহ". chad-dekhar-dua has NO Hisnul
// Muslim number (the old "175" claim was wrong).
export const duas = ${JSON.stringify(duas, null, 2)};

export function getDuaBySlug(slug) {
  if (!slug) return undefined;
  return duas.find((d) => d.slug === slug);
}

export function isDuaSlug(slug) {
  return typeof slug === 'string' && duas.some((d) => d.slug === slug);
}
`;

writeFileSync(join(root, 'server-data/duaData.js'), out, 'utf8');
console.log(`server-data/duaData.js regenerated (${duas.length} duas).`);

// Slim router index — src/data/duaIndex.ts. The App router and the homepage
// quick-link chips only need slug/title/category/meaning/source, so they
// import this ~52 KB index instead of src/data/duas.ts (the full ~174 KB
// duas.json with Arabic, transliteration, FAQs and fazilat). The full data
// stays in src/data/duas.ts, imported only by the lazily loaded
// DuaLibraryPage — so the homepage's main JS bundle no longer carries it
// (PageSpeed mobile LCP/INP, Dec 2026). Regenerated here so it can never
// drift from duas.json (this script runs in `prebuild` before every build).
// Compact tuple rows [slug,title,category,meaning,collection,number,grading]:
// field names repeated 186x cost ~25KB in the initial bundle. Meaning is
// only used for the meta description, so cap it at 110 chars.
const slim = duas.map((d) => [d.slug, d.titleBn, d.category,
  (d.meaning || '').slice(0, 110), d.sourceCollection, d.sourceNumber, d.sourceGrading]);
const indexOut = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/duas.json. Regenerate with:
//   node scripts/sync-dua-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Slim index for the App router (slug check + SEO title/description) and
// the homepage quick-link chips: only the fields routing needs. The full
// dua bodies (Arabic, transliteration, FAQs, fazilat) live in
// src/data/duas.ts, imported only by the lazily loaded DuaLibraryPage.
export interface DuaIndexEntry {
  slug: string;
  titleBn: string;
  category: string;
  meaning: string;
  sourceCollection: string;
  sourceNumber: string;
  sourceGrading: string;
}

const ROWS: string[][] = ${JSON.stringify(slim)};
export const DUA_INDEX: DuaIndexEntry[] = ROWS.map((r) => ({
  slug: r[0], titleBn: r[1], category: r[2], meaning: r[3],
  sourceCollection: r[4], sourceNumber: r[5], sourceGrading: r[6],
}));

export function getDuaIndexBySlug(slug: string | null | undefined): DuaIndexEntry | undefined {
  if (!slug) return undefined;
  return DUA_INDEX.find((d) => d.slug === slug);
}

export function isDuaSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && DUA_INDEX.some((d) => d.slug === slug);
}
`;

writeFileSync(join(root, 'src/data/duaIndex.ts'), indexOut, 'utf8');
console.log(`src/data/duaIndex.ts regenerated (${slim.length} duas).`);
