/**
 * Vercel Serverless Function: RSS 2.0 feed (/rss.xml, also /feed.xml).
 *
 * GEO audit follow-up (5 Dec 2026): both /rss.xml and /feed.xml were
 * 404, so AI tools and feed readers had no subscription endpoint.
 * vercel.json rewrites both paths to this function.
 *
 * On every request the function reads the published articles from
 * Supabase (same public publishable key as api/og.js and api/sitemap.js
 * — already public, embedded in the live JS bundle) and returns the
 * latest 20 as RSS 2.0 items, so an article published from the admin
 * panel shows up in the feed immediately, with no redeploy.
 *
 * If Supabase cannot be reached, it answers 503 (with Retry-After)
 * instead of a stale or empty feed — feed readers retry on 503.
 *
 * Plain JavaScript on purpose: no TypeScript transpilation step is
 * involved in building this function (same as api/og.js, api/sitemap.js).
 */

const SITE_URL = 'https://islamibankingdiploma-4f7m.vercel.app';
const SUPABASE_URL = 'https://cdgkjgjltlrihipnvpxb.supabase.co';
// Public publishable key (already public: embedded in the live JS bundle).
const SUPABASE_KEY = 'sb_publishable_LOWfR5rUGwFsaj68oam1Mw_B2zwlyCF';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
// The seed "Article test" article: the app hides it from public lists
// (src/services/storage.ts filters out slug 'article-publish'), so the
// feed must not list it either.
const EXCLUDED_SLUGS = new Set(['article-publish']);

const FEED_ITEMS = 20;

const CHANNEL = {
  title: 'ইসলামী ব্যাংকিং ডিপ্লোমা — Islami Banking Diploma',
  description:
    'Diploma in Islamic Banking (DIB) পরীক্ষার উন্মুক্ত পাঠাগার — বিগত সালের প্রশ্নের মডেল উত্তর, সম্পূর্ণ গাইড ও ইসলামী ব্যাংকিং বিষয়ে নিবন্ধ। Free DIB Part 1 books, model answers and guides.',
  language: 'bn',
};

function escapeXml(value) {
  return String(value)
    // Strip control characters forbidden in XML 1.0.
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function oneLine(text, max = 300) {
  const clean = String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut) + '…';
}

/** Parse a date value into a Date, or null when it is missing/invalid. */
function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Fetch the published articles from Supabase. Mirrors the app's own rule
 * (src/services/storage.ts): a row is a draft only when is_published is
 * explicitly false, and slug 'article-publish' is never listed publicly.
 * Returns null on any failure so the caller can answer 503.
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
      const data = (row && row.data) || {};
      const slug = data.slug;
      if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue;
      if (EXCLUDED_SLUGS.has(slug)) continue;
      if (row.is_published === false) continue;
      // pubDate prefers the article's published date, then the row's
      // updated_at (always present). Items with neither are skipped.
      const pubDate = parseDate(data.publishedDate || data.publishedAt) || parseDate(row.updated_at);
      if (!pubDate) continue;
      articles.push({
        slug,
        title: data.titleBn || data.title || slug,
        description: oneLine(data.summaryBn || data.summary || ''),
        link: `${SITE_URL}/diploma/${slug}`,
        pubDate,
      });
    }
    // Newest first.
    articles.sort((a, b) => b.pubDate - a.pubDate || a.slug.localeCompare(b.slug));
    return articles;
  } catch {
    return null;
  }
}

function renderRss(items) {
  const lastBuildDate = items.length > 0 ? items[0].pubDate.toUTCString() : new Date().toUTCString();
  const body = items
    .map(
      (item) => `  <item>
    <title>${escapeXml(item.title)}</title>
    <link>${escapeXml(item.link)}</link>
    <guid isPermaLink="true">${escapeXml(item.link)}</guid>
    <pubDate>${item.pubDate.toUTCString()}</pubDate>
${item.description ? `    <description>${escapeXml(item.description)}</description>\n` : ''}  </item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n  <title>${escapeXml(CHANNEL.title)}</title>\n  <link>${escapeXml(SITE_URL)}/</link>\n  <description>${escapeXml(CHANNEL.description)}</description>\n  <language>${CHANNEL.language}</language>\n  <atom:link href="${escapeXml(SITE_URL)}/rss.xml" rel="self" type="application/rss+xml" />\n  <lastBuildDate>${lastBuildDate}</lastBuildDate>\n${body}\n</channel>\n</rss>\n`;
}

export default async function handler(req, res) {
  const articles = await fetchArticles();
  if (!articles) {
    res.status(503);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '3600');
    res.send('Service Unavailable — the article feed could not be loaded. Please retry later.');
    return;
  }
  const xml = renderRss(articles.slice(0, FEED_ITEMS));
  res.status(200);
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.send(xml);
}
