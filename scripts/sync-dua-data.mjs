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
