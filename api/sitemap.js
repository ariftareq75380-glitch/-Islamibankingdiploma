/**
 * Vercel Serverless Function: dynamic sitemap.xml.
 *
 * The old sitemap was a static file (public/sitemap.xml) that was last
 * updated by hand, so new articles never appeared in it — Google could not
 * discover the most-read books (Code 103/104/105-notes/105-English/
 * 106-repeated). That file is deleted; vercel.json rewrites /sitemap.xml
 * to this function instead.
 *
 * On every request the function reads the published articles from Supabase
 * (same public publishable key as api/og.js — already public, embedded in
 * the live JS bundle) and builds the XML, so an article published from the
 * admin panel shows up in the sitemap immediately, with no redeploy.
 *
 * If Supabase cannot be reached, it falls back to a hardcoded list of the
 * known published articles, so Googlebot always gets a valid sitemap
 * instead of an error or an empty one.
 *
 * Plain JavaScript on purpose: no TypeScript transpilation step is involved
 * in building this function (same as api/og.js).
 */

const SITE_URL = 'https://islamibankingdiploma-4f7m.vercel.app';
const SUPABASE_URL = 'https://cdgkjgjltlrihipnvpxb.supabase.co';
// Public publishable key (already public: embedded in the live JS bundle).
const SUPABASE_KEY = 'sb_publishable_LOWfR5rUGwFsaj68oam1Mw_B2zwlyCF';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
// The seed "Article test" article: the app hides it from public lists
// (src/services/storage.ts filters out slug 'article-publish'), so the
// sitemap must not list it either.
const EXCLUDED_SLUGS = new Set(['article-publish']);

// Static (non-article) pages, carried over from the old static sitemap.xml.
const STATIC_URLS = [
  { loc: `${SITE_URL}/`, lastmod: '2026-11-28', changefreq: 'daily', priority: '1.0' },
  { loc: `${SITE_URL}/diploma`, lastmod: '2026-11-28', changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_URL}/previous-questions`, lastmod: '2026-10-31', changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_URL}/pdf-library`, lastmod: '2026-11-26', changefreq: 'daily', priority: '0.9' },
  { loc: `${SITE_URL}/mock-test`, lastmod: '2026-10-31', changefreq: 'weekly', priority: '0.85' },
  { loc: `${SITE_URL}/quiz`, lastmod: '2026-11-26', changefreq: 'daily', priority: '0.85' },
  { loc: `${SITE_URL}/banking`, lastmod: '2026-10-31', changefreq: 'weekly', priority: '0.85' },
  { loc: `${SITE_URL}/islamic-studies`, lastmod: '2026-10-31', changefreq: 'weekly', priority: '0.8' },
  { loc: `${SITE_URL}/quran-hadith`, lastmod: '2026-10-31', changefreq: 'weekly', priority: '0.8' },
  { loc: `${SITE_URL}/fiqh-fatwa`, lastmod: '2026-10-31', changefreq: 'weekly', priority: '0.8' },
  { loc: `${SITE_URL}/articles`, lastmod: '2026-11-26', changefreq: 'daily', priority: '0.85' },
  { loc: `${SITE_URL}/job-circulars`, lastmod: '2026-11-20', changefreq: 'daily', priority: '0.85' },
  { loc: `${SITE_URL}/education-news`, lastmod: '2026-11-26', changefreq: 'daily', priority: '0.85' },
  { loc: `${SITE_URL}/faq`, lastmod: '2026-10-31', changefreq: 'monthly', priority: '0.7' },
  { loc: `${SITE_URL}/submit-article`, lastmod: '2026-11-28', changefreq: 'monthly', priority: '0.6' },
  { loc: `${SITE_URL}/about`, lastmod: '2026-10-31', changefreq: 'monthly', priority: '0.6' },
  { loc: `${SITE_URL}/contact`, lastmod: '2026-10-31', changefreq: 'monthly', priority: '0.6' },
  { loc: `${SITE_URL}/privacy`, lastmod: '2026-10-31', changefreq: 'yearly', priority: '0.4' },
  { loc: `${SITE_URL}/disclaimer`, lastmod: '2026-10-31', changefreq: 'yearly', priority: '0.4' },
  { loc: `${SITE_URL}/zakat-calculator`, lastmod: '2026-11-02', changefreq: 'monthly', priority: '0.85' },
];

// Subject hub pages (/subject/101 ... /subject/206) — the same static-page
// treatment as the other routes: weekly, 0.85. They live in the SPA, so
// they are listed here directly (they are not articles and Supabase has
// no rows for them).
const SUBJECT_CODES = ['101', '102', '103', '104', '105', '106', '201', '202', '203', '204', '205', '206'];
const SUBJECT_URLS = SUBJECT_CODES.map((code) => ({
  loc: `${SITE_URL}/subject/${code}`,
  lastmod: '2026-11-30',
  changefreq: 'weekly',
  priority: '0.85',
}));

// Fallback article list, used only when Supabase cannot be reached.
// Kept in sync with the published articles as of 2026-11-28 (31 articles:
// every published row except the seed 'article-publish' test article).
// Dates are the articles' real published dates from Supabase.
const FALLBACK_ARTICLES = [
  { slug: 'strategic-roadmap-to-ace-dib-examination', lastmod: '2024-03-02' },
  { slug: 'riba-vs-profit-fundamental-distinctions', lastmod: '2024-04-10' },
  { slug: 'dynamics-and-challenges-of-islamic-banking-bangladesh', lastmod: '2024-05-18' },
  { slug: 'mudaraba-definition', lastmod: '2024-06-01' },
  { slug: 'has-nominee-the-rights-to-know-account-holder-s-bank-balance-', lastmod: '2026-10-30' },
  { slug: 'bfiu-circular-26-summary', lastmod: '2026-10-31' },
  { slug: 'bfiu-circular-26', lastmod: '2026-11-01' },
  { slug: 'zakat-nisab', lastmod: '2026-11-16' },
  { slug: 'dib-part-1-code-105-business-communication-model-answers-english', lastmod: '2026-11-18' },
  { slug: 'dib-part-1-code-106-model-answers', lastmod: '2026-11-18' },
  { slug: 'dib-part-1-105-repeated-questions-notes', lastmod: '2026-11-19' },
  { slug: 'dib-part-1-106-repeated-model-answers', lastmod: '2026-11-19' },
  { slug: 'dib-part-1-103-repeated-model-answers', lastmod: '2026-11-19' },
  { slug: 'str-sar-ctr-bangla', lastmod: '2026-11-20' },
  { slug: 'dib-part-1-104-repeated-model-answers', lastmod: '2026-11-20' },
  { slug: 'bfiu-circular-26-master-circular-bangla', lastmod: '2026-11-20' },
  { slug: 'kyc-cdd-edd-bangla', lastmod: '2026-11-20' },
  { slug: 'ml-tf-definitions-stages-bangla', lastmod: '2026-11-21' },
  { slug: 'november-2026-exam-common-analysis-103-104', lastmod: '2026-11-21' },
  { slug: 'tbml-bangla', lastmod: '2026-11-22' },
  { slug: 'e-kyc-bangla', lastmod: '2026-11-23' },
  { slug: 'ntrca-230-nombor-khoshra-bidhimala-viva-30-police-verification', lastmod: '2026-11-24' },
  { slug: 'ntrca-nobom-shikkhok-niyog-porikkha-220-nombor-prostab', lastmod: '2026-11-24' },
  { slug: '75738-shikkhok-pod-ntrca-niyog-biggapti', lastmod: '2026-11-24' },
  { slug: '18th-batch-9842-shuparish-bonchito-shahbagh-abosthan', lastmod: '2026-11-24' },
  { slug: 'risk-compliance-structure-bangla', lastmod: '2026-11-24' },
  { slug: 'mfs-wire-correspondent-bangla', lastmod: '2026-11-25' },
  { slug: 'dib-part-1-106-model-answers-2023-2025', lastmod: '2026-11-26' },
  { slug: '2026-sokol-chakri-porikkhar-proshner-somadhan-eksathe', lastmod: '2026-11-26' },
  { slug: 'ntrca-shikkhok-niyog-porikkha-400-nombor-prostab', lastmod: '2026-11-26' },
  { slug: 'bpsc-junior-instructor-technical-mcq-30-november-2026', lastmod: '2026-11-26' },
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function validLastmod(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/**
 * Fetch the published articles from Supabase. Mirrors the app's own rule
 * (src/services/storage.ts): a row is a draft only when is_published is
 * explicitly false, and slug 'article-publish' is never listed publicly.
 * Returns null on any failure so the caller can fall back.
 */
async function fetchArticles() {
  try {
    const qs = new URLSearchParams();
    qs.set('select', 'data,is_published,updated_at');
    qs.set('limit', '1000');
    const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs.toString()}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows)) return null;
    const articles = [];
    for (const row of rows) {
      const slug = row && row.data ? row.data.slug : null;
      if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue;
      if (EXCLUDED_SLUGS.has(slug)) continue;
      if (row.is_published === false) continue;
      articles.push({
        slug,
        lastmod: validLastmod(typeof row.updated_at === 'string' ? row.updated_at.slice(0, 10) : null),
      });
    }
    return articles;
  } catch {
    return null;
  }
}

function renderSitemap(urls) {
  const body = urls
    .map((u) => {
      const lastmod = u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '';
      const changefreq = u.changefreq ? `\n    <changefreq>${u.changefreq}</changefreq>` : '';
      const priority = u.priority ? `\n    <priority>${u.priority}</priority>` : '';
      return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${lastmod}${changefreq}${priority}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export default async function handler(req, res) {
  const live = await fetchArticles();
  const articles = live && live.length > 0 ? live : FALLBACK_ARTICLES;
  // Newest first, so the freshest books sit at the top of the file.
  const sorted = [...articles].sort((a, b) => {
    const byDate = (b.lastmod || '').localeCompare(a.lastmod || '');
    return byDate !== 0 ? byDate : a.slug.localeCompare(b.slug);
  });

  const seen = new Set();
  const urls = [];
  for (const u of STATIC_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of SUBJECT_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const a of sorted) {
    const loc = `${SITE_URL}/diploma/${a.slug}`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    urls.push({ loc, lastmod: a.lastmod, changefreq: 'monthly', priority: '0.85' });
  }

  const xml = renderSitemap(urls);
  res.status(200);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.send(xml);
}
