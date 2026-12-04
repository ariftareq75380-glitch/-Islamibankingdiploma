/**
 * Homepage full-text search, powered by MiniSearch (MIT, zero deps).
 *
 * The homepage search used to match only article titles, summaries, tags
 * and keywords — a word that appears only inside an article's body never
 * found it. This module indexes the whole body text (Bengali + English)
 * at runtime and returns article slugs in relevance order.
 *
 * Why runtime, not build time: article content lives in Supabase and
 * changes from the admin panel without redeploys, so a build-time index
 * would go stale. The index is built lazily — only on the first real
 * search, never on homepage load — and cached for the session. Indexing
 * ~175 KB of text takes milliseconds (addAllAsync keeps it off the UI
 * thread). If the fetch or the build fails, callers fall back to the old
 * substring search; this module never throws.
 *
 * Bengali notes: MiniSearch's default tokenizer splits on Unicode
 * whitespace/punctuation, which keeps Bengali words intact. processTerm
 * reuses the site's own normalizeSearchText, so "১০৪" finds "104" and
 * vice versa. prefix: true covers Bengali inflected forms (suffixes),
 * fuzzy: 0.2 tolerates typos.
 */

import MiniSearch from 'minisearch';
import { StorageService, type ArticleSearchText } from '../services/storage';
import { normalizeSearchText } from './searchNormalize';

export interface SearchDocument {
  /** Article slug — the MiniSearch document id. */
  id: string;
  title: string;
  titleBn: string;
  summary: string;
  summaryBn: string;
  categoryBn: string;
  keywords: string;
  tags: string;
  contentBn: string;
  contentEn: string;
}

/**
 * Strip HTML tags (some bodies are mixed TipTap HTML) and Markdown
 * markers so the index holds words only — otherwise tag names such as
 * "strong" would become searchable tokens.
 */
function cleanText(value: string): string {
  return (value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_`>|[\]()]/g, ' ');
}

function toDocument(row: ArticleSearchText): SearchDocument {
  return {
    id: row.slug,
    title: row.title,
    titleBn: row.titleBn,
    summary: row.summary,
    summaryBn: row.summaryBn,
    categoryBn: row.categoryBn,
    keywords: row.keywords.join(' '),
    tags: row.tags.join(' '),
    contentBn: cleanText(row.contentMarkdownBn),
    contentEn: cleanText(row.contentMarkdownEn),
  };
}

let indexPromise: Promise<MiniSearch<SearchDocument>> | null = null;

/** Build (once per session) and return the article search index. */
export function ensureArticleSearchIndex(): Promise<MiniSearch<SearchDocument>> {
  if (indexPromise) return indexPromise;
  indexPromise = (async () => {
    const rows = await StorageService.getArticlesSearchText();
    const mini = new MiniSearch<SearchDocument>({
      fields: ['title', 'titleBn', 'summary', 'summaryBn', 'keywords', 'tags', 'categoryBn', 'contentBn', 'contentEn'],
      storeFields: ['id'],
      // Same normalization as the rest of the site (lowercase + Bengali
      // digits to Latin), applied to both indexed terms and queries.
      processTerm: (term) => normalizeSearchText(term),
      searchOptions: {
        boost: { title: 3, titleBn: 3, summary: 2, summaryBn: 2, keywords: 2, tags: 2 },
        prefix: true,
        fuzzy: 0.2,
      },
    });
    await mini.addAllAsync(rows.map(toDocument));
    return mini;
  })();
  // A failed build must not poison the cache: drop it so the next
  // keystroke retries instead of failing forever.
  indexPromise.catch(() => {
    indexPromise = null;
  });
  return indexPromise;
}

/**
 * Article slugs matching `query` across the full body text, in relevance
 * order. [] when the query is too short or nothing matches; null when the
 * index could not be built — never throws.
 */
export async function searchArticleSlugs(query: string): Promise<string[] | null> {
  const q = normalizeSearchText(query.trim());
  if (!q || q.length < 2) return [];
  try {
    const mini = await ensureArticleSearchIndex();
    return mini.search(q).map((result) => result.id);
  } catch {
    // Index unavailable (fetch/build failed) — return null so callers
    // fall back to the substring search instead of showing zero results.
    return null;
  }
}
