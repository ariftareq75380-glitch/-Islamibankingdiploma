// Regenerates server-data/hajjData.js from src/data/hajjUmrah.json (the single
// source of truth for the Hajj & Umrah guide, also imported by
// src/data/hajjUmrah.ts).
// Runs automatically as `prebuild` before `bun run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-hajj-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'src/data/hajjUmrah.json'), 'utf8'));

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/hajjUmrah.json (also imported by
// src/data/hajjUmrah.ts). Regenerate with:
//   node scripts/sync-hajj-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a JSON import, which Vercel's runtime rejects.
// NOTE: references are stored exactly as verified — never invent a dalil,
// ayah/hadith number or grading. Package prices are deliberately absent
// (they change yearly); Hajj 2027 dates are Umm al-Qura estimates
// labelled "সম্ভাব্য" in the JSON itself.
export const hajjHub = ${JSON.stringify(data.hub, null, 2)};

export const hajjSteps = ${JSON.stringify(data.steps, null, 2)};

export function getHajjStepBySlug(slug) {
  if (!slug) return undefined;
  return hajjSteps.find((s) => s.slug === slug);
}

export function isHajjStepSlug(slug) {
  return typeof slug === 'string' && hajjSteps.some((s) => s.slug === slug);
}

export function getPrevHajjStep(step) {
  return step.stepNo > 1 ? hajjSteps[step.stepNo - 2] ?? null : null;
}

export function getNextHajjStep(step) {
  return step.stepNo < hajjSteps.length ? hajjSteps[step.stepNo] ?? null : null;
}
`;

writeFileSync(join(root, 'server-data/hajjData.js'), out, 'utf8');
console.log(`server-data/hajjData.js regenerated (${data.steps.length} steps).`);
