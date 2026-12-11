// Regenerates server-data/bisoyData.js from src/data/bisoyTopics.json (the single
// source of truth for the bisoy ayat-hadith library, also imported by
// src/data/bisoyTopics.ts).
// Runs automatically as `prebuild` before `bun run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-bisoy-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'src/data/bisoyTopics.json'), 'utf8'));
const { topics, index } = data;

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/bisoyTopics.json (also imported by
// src/data/bisoyTopics.ts). Regenerate with:
//   node scripts/sync-bisoy-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a JSON import, which Vercel's runtime rejects.
// NOTE: grading strings are displayed exactly as stored — "দা'ঈফ" items
// keep an honest Da'if badge; a null grading shows no badge (never
// guessed); a null translation shows no translation line (R3).
// Fabricated narrations are dropped, not badged — Ibn Majah 65 (মওযূ)
// was removed from the iman topic before publishing.
export const bisoyTopics = ${JSON.stringify(topics, null, 2)};

export const bisoyIndex = ${JSON.stringify(index, null, 2)};

export const BISOY_TOTAL_TOPICS = 532;

export function getBisoyTopicBySlug(slug) {
  if (!slug) return undefined;
  return bisoyTopics.find((t) => t.slug === slug);
}

export function isBisoyTopicSlug(slug) {
  return typeof slug === 'string' && bisoyTopics.some((t) => t.slug === slug);
}
`;

writeFileSync(join(root, 'server-data/bisoyData.js'), out, 'utf8');
const ayat = topics.reduce((n, t) => n + t.ayatCount, 0);
const hadith = topics.reduce((n, t) => n + t.hadithCount, 0);
console.log(
  `server-data/bisoyData.js regenerated (${topics.length} topics, ${index.length} index entries, ${ayat} ayahs + ${hadith} hadiths).`,
);

// Slim router index — src/data/bisoyTopicIndex.ts. The App router only needs
// slug/searchTitle/ayatCount/hadithCount (slug check + SEO title/description),
// so it imports this ~2 KB index instead of src/data/bisoyTopics.ts (the
// full ~908 KB bisoyTopics.json). The full topic bodies stay in
// src/data/bisoyTopics.ts, imported only by the lazily loaded
// BisoyHadithPage — so the homepage's main JS bundle no longer carries
// them (PageSpeed mobile LCP/INP, Dec 2026). Regenerated here so it can
// never drift from bisoyTopics.json (this script runs in `prebuild`
// before every build).
const slim = topics.map((t) => ({
  slug: t.slug,
  searchTitle: t.searchTitle,
  ayatCount: t.ayatCount,
  hadithCount: t.hadithCount,
}));
const indexOut = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/bisoyTopics.json (delivered topics only).
// Regenerate with:
//   node scripts/sync-bisoy-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Slim index for the App router (slug check + SEO title/description):
// only the fields routing needs. The full topic bodies (ayahs, hadiths,
// subtopics) live in src/data/bisoyTopics.ts, imported only by the
// lazily loaded BisoyHadithPage.
export interface BisoyTopicIndexEntry {
  slug: string;
  searchTitle: string;
  ayatCount: number;
  hadithCount: number;
}

export const BISOY_TOPIC_INDEX: BisoyTopicIndexEntry[] = ${JSON.stringify(slim, null, 2)};

export function getBisoyTopicIndexBySlug(slug: string | null | undefined): BisoyTopicIndexEntry | undefined {
  if (!slug) return undefined;
  return BISOY_TOPIC_INDEX.find((t) => t.slug === slug);
}

export function isBisoyTopicSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && BISOY_TOPIC_INDEX.some((t) => t.slug === slug);
}
`;

writeFileSync(join(root, 'src/data/bisoyTopicIndex.ts'), indexOut, 'utf8');
console.log(`src/data/bisoyTopicIndex.ts regenerated (${slim.length} topics).`);
