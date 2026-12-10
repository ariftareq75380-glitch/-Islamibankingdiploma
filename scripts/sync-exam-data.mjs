// Regenerates server-data/examData.js from src/data/exams.json (the single
// source of truth for the MCQ exam portal, also imported by
// src/data/exams.ts).
// Runs automatically as `prebuild` before `npm run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-exam-data.mjs
//
// IMPORTANT: only exam META is copied (slug, title, description, counts,
// duration, pass mark) — never the questions or the correct-answer keys,
// so the crawler prerender (api/og.js) can never leak answers.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const exams = JSON.parse(readFileSync(join(root, 'src/data/exams.json'), 'utf8'));

const meta = exams.map((e) => ({
  slug: e.slug,
  titleBn: e.titleBn,
  titleEn: e.titleEn,
  descriptionBn: e.descriptionBn,
  durationMinutes: e.durationMinutes,
  negativeMarking: e.negativeMarking,
  passPercent: e.passPercent,
  sourceBn: e.sourceBn,
  questionCount: e.questions.length,
}));

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/exams.json (also imported by
// src/data/exams.ts). Regenerate with:
//   node scripts/sync-exam-data.mjs
// (runs automatically as \`prebuild\` before \`npm run build\`).
// META ONLY — questions and correct-answer keys are deliberately NOT
// copied here, so the prerender (api/og.js) can never leak answers.
export const examMeta = ${JSON.stringify(meta, null, 2)};

export function getExamMetaBySlug(slug) {
  if (!slug) return undefined;
  return examMeta.find((e) => e.slug === slug);
}

export function isExamSlug(slug) {
  return typeof slug === 'string' && examMeta.some((e) => e.slug === slug);
}
`;

writeFileSync(join(root, 'server-data/examData.js'), out, 'utf8');
console.log(`server-data/examData.js regenerated (${meta.length} exams).`);
