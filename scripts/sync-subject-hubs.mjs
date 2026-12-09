// Regenerates server-data/subjectHubs.js from src/data/subjects.ts,
// src/data/subjectFaqs.ts and src/data/bookDescriptors.ts (the single
// source of truth for the DIB subject catalogue, the slug/tag -> subject
// mapping helpers, the per-subject FAQs, and the hub book badges +
// descriptors — also imported by src/components/SubjectHubPage.tsx and
// the homepage subject cards). The TS sources are bundled with esbuild (a
// devDependency already in the repo), so the mapping code and the 60 FAQs
// in server-data/ are always the exact code/data the SPA renders — never a
// hand-maintained copy. Runs automatically as `prebuild` before
// `npm run build`, so the server copy can never drift. Run by hand with:
//   node scripts/sync-subject-hubs.mjs
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const ENTRY = `export {
  SUBJECTS,
  getSubjectByCode,
  isSubjectCode,
  articleSubjectCodes,
  getSubjectArticles,
  hasArticlePdf,
  isGuideArticle,
  isRepeatedArticle,
  subjectQuestionBankArticles,
  subjectModelAnswerArticles,
  subjectGuideArticles,
  DIPLOMA_GUIDE_SLUG,
} from '../src/data/subjects.ts';
export { SUBJECT_FAQS, getSubjectFaqs } from '../src/data/subjectFaqs.ts';
export {
  getBookBadges,
  getBookDescriptor,
  bookLanguageLabel,
  bookTypeLabel,
} from '../src/data/bookDescriptors.ts';
`;

const result = await build({
  stdin: { contents: ENTRY, loader: 'ts', resolveDir: join(root, 'scripts') },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});

const bundled = result.outputFiles[0].text;
const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/subjects.ts + src/data/subjectFaqs.ts
// + src/data/bookDescriptors.ts
// (also imported by src/components/SubjectHubPage.tsx).
// Bundled with esbuild from the TS sources, so the slug/tag mapping
// helpers and the 60 FAQs in server-data/ are always the exact code/data the
// SPA renders. Regenerate with:
//   node scripts/sync-subject-hubs.mjs
// (runs automatically as \`prebuild\` before \`npm run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a TS transpilation step.
${bundled}`;

writeFileSync(join(root, 'server-data/subjectHubs.js'), out, 'utf8');

const { SUBJECTS, SUBJECT_FAQS } = await import(
  join(root, 'server-data/subjectHubs.js') + `?v=${Date.now()}`
);
const faqCount = Object.values(SUBJECT_FAQS).reduce((n, list) => n + list.length, 0);
console.log(
  `server-data/subjectHubs.js regenerated (${SUBJECTS.length} subjects, ${faqCount} FAQs).`,
);
