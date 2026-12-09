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
