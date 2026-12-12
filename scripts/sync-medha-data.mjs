// Regenerates server-data/medhaData.js from src/data/medhaBooks.json
// (single source of truth for the মেধা সিরিজ books, also imported by
// src/data/medhaBooks.ts). Runs as part of `prebuild`.
//   node scripts/sync-medha-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const books = JSON.parse(readFileSync(join(root, 'src/data/medhaBooks.json'), 'utf8'));

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/medhaBooks.json (also imported by
// src/data/medhaBooks.ts). Regenerate with:
//   node scripts/sync-medha-data.mjs
// (runs automatically as \`prebuild\` before \`npm run build\`).
export const medhaBooks = ${JSON.stringify(books, null, 2)};

export function getMedhaBookBySlug(slug) {
  if (!slug) return undefined;
  return medhaBooks.find((b) => b.slug === slug);
}

export function isMedhaSlug(slug) {
  return typeof slug === 'string' && medhaBooks.some((b) => b.slug === slug);
}
`;

writeFileSync(join(root, 'server-data/medhaData.js'), out, 'utf8');
console.log(`server-data/medhaData.js regenerated (${books.length} books).`);
