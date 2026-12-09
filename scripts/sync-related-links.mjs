// Regenerates server-data/relatedLinks.js from src/data/relatedLinks.json (the single
// source of truth for the internal-linking map, also imported by
// src/components/ArticleDetailView.tsx and src/components/HomeLinkBlock.tsx).
// Runs automatically as `prebuild` before `npm run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-related-links.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const relatedLinks = JSON.parse(readFileSync(join(root, 'src/data/relatedLinks.json'), 'utf8'));

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/relatedLinks.json (also imported by
// src/components/ArticleDetailView.tsx and src/components/HomeLinkBlock.tsx).
// Regenerate with:
//   node scripts/sync-related-links.mjs
// (runs automatically as \`prebuild\` before \`npm run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a JSON import, which Vercel's runtime rejects.
export const relatedLinks = ${JSON.stringify(relatedLinks, null, 2)};
`;

writeFileSync(join(root, 'server-data/relatedLinks.js'), out, 'utf8');
const articleCount = Object.keys(relatedLinks.articleLinks || {}).length;
const linkCount = Object.values(relatedLinks.articleLinks || {}).reduce(
  (n, links) => n + links.length,
  0,
);
console.log(
  `server-data/relatedLinks.js regenerated (${articleCount} articles, ${linkCount} article links, ${(relatedLinks.homeLinks || []).length} home links).`,
);
