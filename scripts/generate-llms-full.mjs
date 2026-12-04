/**
 * Generate public/llms-full.txt — the fuller companion to public/llms.txt
 * (llmstxt.org convention: llms.txt is the concise index, llms-full.txt
 * carries the fuller content). GEO audit fix #5 (5 Dec 2026): the site
 * lost one llms point because /llms-full.txt was 404.
 *
 * What it does: takes public/llms.txt as the base, then appends
 *   - "All articles" — every published article (same listing rule as
 *     api/og.js: skip the 'article-publish' seed and rows with
 *     is_published explicitly false), grouped by category, with title,
 *     link, one-line summary and published date;
 *   - "Subject hubs" — the 12 DIB subject hubs from api/subjectHubs.js;
 *   - "Frequently asked questions" — from src/data/faq.json.
 *
 * Nothing is invented: every entry comes from the live Supabase rows
 * or the repo files above. Run manually after publishing new articles:
 *   node scripts/generate-llms-full.mjs
 * Deliberately NOT in the `prebuild` chain: it fetches Supabase over
 * the network, and a network hiccup must never break the site build.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SUBJECTS } from '../api/subjectHubs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const SITE_URL = 'https://islamibankingdiploma-4f7m.vercel.app';
const SUPABASE_URL = 'https://cdgkjgjltlrihipnvpxb.supabase.co';
// Public publishable key (already public: embedded in the live JS bundle).
const SUPABASE_KEY = 'sb_publishable_LOWfR5rUGwFsaj68oam1Mw_B2zwlyCF';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

function oneLine(text, max = 200) {
  const clean = String(text || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut) + '…';
}

async function fetchPublishedArticles() {
  const qs = new URLSearchParams();
  qs.set('select', 'data,is_published');
  qs.set('limit', '1000');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs.toString()}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Supabase articles fetch failed: HTTP ${response.status}`);
  }
  const rows = await response.json();
  const articles = [];
  for (const row of rows) {
    const data = (row && row.data) || {};
    const slug = data.slug;
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue;
    if (slug === 'article-publish') continue;
    if (row.is_published === false) continue;
    articles.push(data);
  }
  return articles;
}

async function main() {
  const base = readFileSync(path.join(repoRoot, 'public', 'llms.txt'), 'utf8').trimEnd();
  const articles = await fetchPublishedArticles();
  const faqs = JSON.parse(readFileSync(path.join(repoRoot, 'src', 'data', 'faq.json'), 'utf8'));

  const sections = [];

  // The base file's "fetch and render JavaScript" note is stale for the
  // full file: the complete article list is in this file, below.
  const baseFixed = base.replace(
    /- \[The site is a JavaScript single-page app; article content renders client-side\. For full article text, fetch the article page and render JavaScript, or use the sitemap\]\(https:\/\/islamibankingdiploma-4f7m\.vercel\.app\/sitemap\.xml\)/,
    '- [This is the full version (llms-full.txt). The complete article list with summaries is in the "All articles" section below; llms.txt is the concise index of this file](https://islamibankingdiploma-4f7m.vercel.app/llms.txt)',
  );

  // All articles, grouped by category (first-seen order).
  const byCategory = new Map();
  for (const a of articles) {
    const cat = a.categoryBn || a.category || 'Other';
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat).push(a);
  }
  const articleLines = [`## All articles (${articles.length})`, ''];
  for (const [cat, list] of byCategory) {
    articleLines.push(`### ${cat}`, '');
    for (const a of list) {
      const title = a.titleBn || a.title || a.slug;
      const url = `${SITE_URL}/diploma/${a.slug}`;
      const summary = oneLine(a.summaryBn || a.summary || '');
      const date = a.publishedDate || a.publishedAt || '';
      const datePart = date ? ` (Published: ${String(date).slice(0, 10)})` : '';
      articleLines.push(`- [${title}](${url})${summary ? ` — ${summary}` : ''}${datePart}`);
    }
    articleLines.push('');
  }
  sections.push(articleLines.join('\n'));

  // Subject hubs.
  const hubLines = ['## Subject hubs (DIB Part 1 & Part 2)', ''];
  for (const s of SUBJECTS) {
    hubLines.push(
      `- [Code ${s.code} — ${s.nameBn} (DIB Part ${s.part})](${SITE_URL}/subject/${s.code})`,
    );
  }
  hubLines.push('');
  sections.push(hubLines.join('\n'));

  // FAQs (Bengali, the site's default language).
  const faqLines = ['## Frequently asked questions', ''];
  for (const item of faqs) {
    faqLines.push(`### ${item.questionBn}`, '');
    faqLines.push(oneLine(item.answerBn || '', 400));
    faqLines.push('');
  }
  sections.push(faqLines.join('\n'));

  const out = `${baseFixed}\n\n${sections.join('\n')}`;
  const outPath = path.join(repoRoot, 'public', 'llms-full.txt');
  writeFileSync(outPath, out, 'utf8');
  console.log(
    `Wrote ${outPath}: ${articles.length} articles, ${SUBJECTS.length} hubs, ${faqs.length} FAQs, ${out.length} bytes.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
