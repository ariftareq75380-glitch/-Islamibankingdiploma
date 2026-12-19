import { PdfResource, Article, SiteSettings, AppSettings } from '../types';
// NOTE: sampleArticles/samplePdfResources from mockData are deliberately
// NOT imported here — content.json (bundled, always present) is the real
// fallback, and the sample data was ~60 KB of dead weight in the initial
// bundle every visitor downloads.
import { initialSiteSettings, defaultAppSettings } from '../data/mockData';
import contentData from '../data/content.json';
// Lazy Supabase (20 Dec 2026 perf guard): the 217 KB client must NOT be
// in the initial bundle every visitor downloads. It loads on first
// actual data/auth use, after first paint. Do not re-add a static
// import here or in App.tsx — scripts/check-perf-budget.mjs fails.
let supabasePromise: Promise<any> | null = null;
const getSupabase = (): Promise<any> => {
  if (!supabasePromise) supabasePromise = import('../utils/supabase').then((m) => m.supabase);
  return supabasePromise;
};
import { todayDateKey, type QuizQuestion } from '../data/quizQuestions';

// Production console noise: the data-source diagnostics in this file
// (fallback notices, load confirmations) go through devLog/devWarn so a
// live visitor's console stays clean; developers still see the full
// story in dev builds. Real failures keep console.error as-is.
const devLog = (...args: unknown[]) => {
  // eslint-disable-next-line no-console
  if (import.meta.env.DEV) console.log(...args);
};
const devWarn = (...args: unknown[]) => {
  // eslint-disable-next-line no-console
  if (import.meta.env.DEV) console.warn(...args);
};

export interface QuizDayStats {
  participants: number;
  perQuestion: Record<string, { correct: number; total: number }>;
}

const STORAGE_KEYS = {
  BOOKMARKS: 'ikl_bookmarked_ids_v1'
};

// Perf: non-critical analytics/counts must not compete with the page's first
// paint for bandwidth and connections. View counts and the site-visit insert
// are tiny numbers the visitor never waits on, so they run when the browser
// is idle (requestIdleCallback, guaranteed within 3s) instead of on mount.
const waitForIdle = (): Promise<void> =>
  new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(() => resolve(), { timeout: 3000 });
    } else {
      setTimeout(() => resolve(), 1500);
    }
  });

// Map one Supabase `articles` row to the Article the app renders.
// Shared by getArticles (full list) and getArticleBySlug (single row)
// so both paths apply the same column syncs.
const mapArticleRow = (row: any): Article | null => {
  if (!row?.data) return null;
  const article = { ...(row.data as Article) };

  // Sync is_highlighted boolean to article.featured
  if (typeof row.is_highlighted === 'boolean') {
    article.featured = row.is_highlighted;
  }

  // Sync is_published to status and isDraft
  if (row.is_published === false) {
    article.status = 'draft';
    article.isDraft = true;
  }

  // Sync pdf_url
  if (row.pdf_url) {
    article.pdfUrl = row.pdf_url;
    article.pdf_url = row.pdf_url;
  }

  // Sync cover_image
  if (row.cover_image) {
    article.coverImage = row.cover_image;
  }

  return article;
};

// Map one row of the light list query (getArticlesLight) to an Article.
// The row carries flat metadata keys (data->>slug etc.) instead of the
// whole `data` jsonb, and NO body text: contentMarkdownBn/En are empty
// strings and are filled in later by getArticleBySlug when the article
// is opened. Verified against live data 2026-11-28: `data->tags` and
// `data->keywords` arrive as real JSON arrays, `data->featured` as a
// real boolean, and every other key as a string or null.
const mapLightArticleRow = (row: any): Article | null => {
  if (!row || !row.slug) return null;
  const article: Article = {
    id: row.id || `art-${row.slug}`,
    title: row.title || '',
    titleBn: row.titleBn || row.title || '',
    slug: row.slug,
    author: row.author || 'Admin',
    authorDesignation: row.authorDesignation || '',
    publishedDate: row.publishedDate || row.publishedAt || '',
    readTime: row.readTime || '',
    category: row.category || '',
    categoryBn: row.categoryBn || row.category || '',
    summary: row.summary || '',
    summaryBn: row.summaryBn || row.summary || '',
    contentMarkdownEn: '',
    contentMarkdownBn: '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    coverImage: row.coverImage || undefined,
    featured: typeof row.is_highlighted === 'boolean' ? row.is_highlighted : row.featured === true,
    menuCategory: row.menuCategory || undefined,
    publishedAt: row.publishedAt || row.publishedDate || null,
    pdfId: row.pdfId || null,
    pdfUrl: row.pdf_url || null,
    pdf_url: row.pdf_url || null,
    status: row.is_published === false ? 'draft' : 'published',
    isDraft: row.is_published === false,
  };
  return article;
};

// One row of the full-text search query (getArticlesSearchText): the
// fields MiniSearch indexes, and nothing else. Bodies are included but
// coverImage is deliberately NOT selected — its key can carry a base64
// data URI, which would bloat the payload for no search value.
export interface ArticleSearchText {
  slug: string;
  title: string;
  titleBn: string;
  summary: string;
  summaryBn: string;
  categoryBn: string;
  keywords: string[];
  tags: string[];
  contentMarkdownBn: string;
  contentMarkdownEn: string;
}

export const StorageService = {
  // --- Public & Admin Reads from Supabase ---

  // Fetch ONE article by slug instead of the whole table. PostgREST can
  // filter on the JSONB column with the ->> operator; supabase-js
  // percent-encodes it (data-%3E%3Eslug=eq.<slug>), which is the form
  // PostgREST accepts — a raw `data->>slug=` in the query string does
  // not work. Verified live against the DB (2026-11-25): returns the
  // single matching row, null when the slug does not exist. Returns
  // null (never the bundled fallback) on error/empty so callers can
  // tell "not found in Supabase" apart from "Supabase unreachable".
  // No DB change is needed: the table is small and the filter works.
  async getArticleBySlug(slug: string): Promise<Article | null> {
    try {
      const { data, error } = await (await getSupabase())
        .from('articles')
        .select('id, data, is_highlighted, is_published, summary, category, author, cover_image, pdf_url, updated_at')
        .eq('data->>slug', slug)
        .limit(1);

      if (error) {
        devWarn('[Data Source] getArticleBySlug query error:', error.message);
        return null;
      }

      if (!data || data.length === 0) return null;

      const article = mapArticleRow(data[0]);
      if (!article || article.slug === 'article-publish' || article.id === 'article-publish') return null;
      return article;
    } catch (err: any) {
      devWarn('[Data Source] getArticleBySlug exception:', err?.message);
      return null;
    }
  },

  async getArticles(): Promise<Article[]> {
    try {
      const { data, error } = await (await getSupabase())
        .from('articles')
        .select('id, data, is_highlighted, is_published, summary, category, author, cover_image, pdf_url, updated_at')
        // The seed test article is excluded server-side so its bytes
        // (including a ~130 KB base64 cover) never transfer.
        .neq('data->>slug', 'article-publish');

      if (error) {
        devWarn('[Data Source Fallback] Supabase query error reading articles, using fallback content.json:', error.message);
        return this.getFallbackArticles();
      }

      if (!data || data.length === 0) {
        devWarn('[Data Source Fallback] Supabase articles table returned 0 rows, using fallback content.json');
        return this.getFallbackArticles();
      }

      const articles = data
        .map((row: any) => mapArticleRow(row))
        .filter(Boolean)
        .filter((art: any) => art.slug !== 'article-publish' && art.id !== 'article-publish') as Article[];

      if (articles.length === 0) {
        devWarn('[Data Source Fallback] Mapped articles array from Supabase is empty, using fallback content.json');
        return this.getFallbackArticles();
      }

      // Order by data->>'publishedAt' descending, falling back to data->>'publishedDate'
      articles.sort((a, b) => {
        const dateA = a.publishedAt || a.publishedDate || '';
        const dateB = b.publishedAt || b.publishedDate || '';
        return dateB.localeCompare(dateA);
      });

      devLog(`[Data Source: Supabase] Articles loaded successfully (${articles.length} items)`);
      return articles;
    } catch (err: any) {
      devWarn('[Data Source Fallback] Exception reading articles from Supabase, using fallback content.json:', err?.message);
      return this.getFallbackArticles();
    }
  },

  // Light list query: article metadata WITHOUT the body text. The full
  // `data` jsonb carries contentMarkdownBn/En for every article (~1.2 MB
  // for the whole table), so list views (homepage, categories, search)
  // fetch only the fields cards actually render. Verified live 2026-11-28:
  // 32 rows ≈ 56 KB once the 105 book's base64 cover is replaced
  // (the coverImage key still carries it until then). The full body is
  // fetched on demand with getArticleBySlug when an article is opened.
  // NOTE: the row-level cover_image column is deliberately NOT selected:
  // it always duplicates data.coverImage (or is null), so selecting it
  // would double-transfer the 105 book's ~297 KB base64 cover.
  async getArticlesLight(): Promise<Article[]> {
    try {
      const { data, error } = await (await getSupabase())
        .from('articles')
        .select(
          'id, data->>slug, data->>title, data->>titleBn, data->>category, data->>categoryBn, ' +
          'data->>menuCategory, data->>summary, data->>summaryBn, data->>coverImage, data->>pdfId, ' +
          'data->>publishedDate, data->>publishedAt, data->>author, data->>authorDesignation, ' +
          'data->>readTime, data->tags, data->keywords, data->featured, ' +
          'is_highlighted, is_published, pdf_url'
        )
        .neq('data->>slug', 'article-publish');

      if (error) {
        devWarn('[Data Source Fallback] Supabase light query error reading articles, using fallback content.json:', error.message);
        return this.getFallbackArticles();
      }

      if (!data || data.length === 0) {
        devWarn('[Data Source Fallback] Supabase articles table returned 0 rows, using fallback content.json');
        return this.getFallbackArticles();
      }

      const articles = data
        .map((row: any) => mapLightArticleRow(row))
        .filter(Boolean) as Article[];

      if (articles.length === 0) {
        devWarn('[Data Source Fallback] Mapped light articles array is empty, using fallback content.json');
        return this.getFallbackArticles();
      }

      articles.sort((a, b) => {
        const dateA = a.publishedAt || a.publishedDate || '';
        const dateB = b.publishedAt || b.publishedDate || '';
        return dateB.localeCompare(dateA);
      });

      devLog(`[Data Source: Supabase] Light article list loaded (${articles.length} items, no body text)`);
      return articles;
    } catch (err: any) {
      devWarn('[Data Source Fallback] Exception reading light article list, using fallback content.json:', err?.message);
      return this.getFallbackArticles();
    }
  },

  // Search-text query for MiniSearch (homepage full-text search): titles,
  // summaries, keywords/tags, category, and the full body text of every
  // article — ~175 KB total (42 articles, measured 2026-12-03). Only the
  // keys the index needs are selected: coverImage is excluded, so the
  // base64 data URI on the `article-publish` test row never transfers
  // (that row is excluded too, like the light query). No is_published
  // filter here: results are mapped back to the visitor-visible light
  // list before they can surface, so drafts can never appear. Returns
  // [] on any error — callers fall back to the old substring search.
  async getArticlesSearchText(): Promise<ArticleSearchText[]> {
    try {
      const { data, error } = await (await getSupabase())
        .from('articles')
        .select(
          'data->>slug, data->>title, data->>titleBn, data->>summary, data->>summaryBn, ' +
          'data->>categoryBn, data->tags, data->keywords, ' +
          'data->>contentMarkdownBn, data->>contentMarkdownEn'
        )
        .neq('data->>slug', 'article-publish');

      if (error || !data) {
        devWarn('[Search] Supabase search-text query failed, full-text search disabled:', error?.message);
        return [];
      }

      return data
        .filter((row: any) => row && row.slug)
        .map((row: any): ArticleSearchText => ({
          slug: row.slug,
          title: row.title || '',
          titleBn: row.titleBn || row.title || '',
          summary: row.summary || '',
          summaryBn: row.summaryBn || row.summary || '',
          categoryBn: row.categoryBn || '',
          keywords: Array.isArray(row.keywords) ? row.keywords : [],
          tags: Array.isArray(row.tags) ? row.tags : [],
          contentMarkdownBn: row.contentMarkdownBn || '',
          contentMarkdownEn: row.contentMarkdownEn || '',
        }));
    } catch (err: any) {
      devWarn('[Search] Exception reading search text, full-text search disabled:', err?.message);
      return [];
    }
  },

  async getPdfResources(): Promise<PdfResource[]> {
    try {
      const { data, error } = await (await getSupabase())
        .from('resources')
        .select('data');

      if (error) {
        devWarn('[Data Source Fallback] Supabase query error reading resources, using fallback content.json:', error.message);
        return this.getFallbackResources();
      }

      if (!data || data.length === 0) {
        devWarn('[Data Source Fallback] Supabase resources table returned 0 rows, using fallback content.json');
        return this.getFallbackResources();
      }

      const resources = data.map((row: any) => row.data as PdfResource).filter(Boolean);
      if (resources.length === 0) {
        devWarn('[Data Source Fallback] Mapped resources array from Supabase is empty, using fallback content.json');
        return this.getFallbackResources();
      }

      devLog(`[Data Source: Supabase] PDF Resources loaded successfully (${resources.length} items)`);
      return resources;
    } catch (err: any) {
      devWarn('[Data Source Fallback] Exception reading resources from Supabase, using fallback content.json:', err?.message);
      return this.getFallbackResources();
    }
  },

  async getResources(): Promise<PdfResource[]> {
    return this.getPdfResources();
  },

  async getSiteSettings(): Promise<SiteSettings> {
    try {
      const { data, error } = await (await getSupabase())
        .from('site_settings')
        .select('data')
        .maybeSingle();

      if (error || !data || !data.data) {
        if (error) {
          devWarn('[Data Source Fallback] Supabase site_settings query error, using fallback content.json:', error.message);
        } else {
          devWarn('[Data Source Fallback] Supabase site_settings returned 0 rows, using fallback content.json');
        }
        return this.getFallbackSettings();
      }

      devLog('[Data Source: Supabase] Site settings loaded successfully');
      const loaded = data.data as SiteSettings;
      return {
        ...this.getFallbackSettings(),
        ...loaded,
        nisab_amount_bdt: loaded.nisab_amount_bdt ?? defaultAppSettings.nisab_amount_bdt,
        last_updated_date: loaded.last_updated_date ?? defaultAppSettings.last_updated_date,
        gold_rate_22k_per_gram: loaded.gold_rate_22k_per_gram ?? defaultAppSettings.gold_rate_22k_per_gram,
        silver_rate_per_gram: loaded.silver_rate_per_gram ?? defaultAppSettings.silver_rate_per_gram
      };
    } catch (err: any) {
      devWarn('[Data Source Fallback] Exception reading site_settings from Supabase, using fallback content.json:', err?.message);
      return this.getFallbackSettings();
    }
  },

  async getAppSettings(): Promise<AppSettings> {
    try {
      // 1. Try querying app_settings table first
      const { data, error } = await (await getSupabase())
        .from('app_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return {
          id: data.id || 'default',
          nisab_amount_bdt: Number(data.nisab_amount_bdt) || defaultAppSettings.nisab_amount_bdt,
          last_updated_date: String(data.last_updated_date || defaultAppSettings.last_updated_date),
          gold_rate_22k_per_gram: Number(data.gold_rate_22k_per_gram) || defaultAppSettings.gold_rate_22k_per_gram,
          silver_rate_per_gram: Number(data.silver_rate_per_gram) || defaultAppSettings.silver_rate_per_gram,
          updated_at: data.updated_at
        };
      }

      // 2. Fallback to site_settings
      const siteSettings = await this.getSiteSettings();
      return {
        id: 'default',
        nisab_amount_bdt: siteSettings.nisab_amount_bdt || defaultAppSettings.nisab_amount_bdt,
        last_updated_date: siteSettings.last_updated_date || defaultAppSettings.last_updated_date,
        gold_rate_22k_per_gram: siteSettings.gold_rate_22k_per_gram || defaultAppSettings.gold_rate_22k_per_gram,
        silver_rate_per_gram: siteSettings.silver_rate_per_gram || defaultAppSettings.silver_rate_per_gram
      };
    } catch (err: any) {
      devWarn('Error reading app_settings from Supabase:', err?.message);
      return defaultAppSettings;
    }
  },

  async saveAppSettings(settings: AppSettings): Promise<{ success: boolean; message?: string }> {
    try {
      const payload = {
        id: 'default',
        nisab_amount_bdt: Number(settings.nisab_amount_bdt) || defaultAppSettings.nisab_amount_bdt,
        last_updated_date: String(settings.last_updated_date || '').trim() || defaultAppSettings.last_updated_date,
        gold_rate_22k_per_gram: Number(settings.gold_rate_22k_per_gram) || defaultAppSettings.gold_rate_22k_per_gram,
        silver_rate_per_gram: Number(settings.silver_rate_per_gram) || defaultAppSettings.silver_rate_per_gram,
        updated_at: new Date().toISOString()
      };

      // 1. Upsert to app_settings
      const { error: appErr } = await (await getSupabase())
        .from('app_settings')
        .upsert(payload);

      if (appErr) {
        devWarn('Notice saving to app_settings:', appErr.message);
      }

      // 2. Also sync to site_settings
      try {
        const currentSite = await this.getSiteSettings();
        await (await getSupabase())
          .from('site_settings')
          .upsert({
            id: 'default',
            data: {
              ...currentSite,
              nisab_amount_bdt: payload.nisab_amount_bdt,
              last_updated_date: payload.last_updated_date,
              gold_rate_22k_per_gram: payload.gold_rate_22k_per_gram,
              silver_rate_per_gram: payload.silver_rate_per_gram
            },
            updated_at: new Date().toISOString()
          });
      } catch (siteErr: any) {
        devWarn('Notice syncing site_settings:', siteErr?.message);
      }

      return { success: true, message: 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'সেটিংস সংরক্ষণ ব্যর্থ হয়েছে' };
    }
  },

  async getSettings(): Promise<SiteSettings> {
    return this.getSiteSettings();
  },

  // --- Synchronous Fallbacks using static content.json ---

  getFallbackArticles(): Article[] {
    const raw = ((contentData as any)?.articles as Article[]) || [];
    const items = raw
      .filter((art: any) => art.slug !== 'article-publish' && art.id !== 'article-publish')
      .map(art => {
      if (art.id === 'art-1793470369985') {
        return {
          ...art,
          slug: 'bfiu-circular-26-summary'
        };
      }
      return art;
    });

    return items.sort((a, b) => {
      const dateA = a.publishedAt || a.publishedDate || '';
      const dateB = b.publishedAt || b.publishedDate || '';
      return dateB.localeCompare(dateA);
    });
  },

  getFallbackResources(): PdfResource[] {
    return ((contentData as any)?.resources as PdfResource[]) || [];
  },

  getFallbackSettings(): SiteSettings {
    return ((contentData as any)?.siteSettings as SiteSettings) || initialSiteSettings;
  },

  getSyncArticles(): Article[] {
    return this.getFallbackArticles();
  },

  getSyncResources(): PdfResource[] {
    return this.getFallbackResources();
  },

  getSyncSettings(): SiteSettings {
    return this.getFallbackSettings();
  },

  // --- Admin Supabase Write & Delete Functions (Task 2 & Task 3) ---

  async saveArticleToSupabase(article: Article, opts?: { allowPdfClear?: boolean }): Promise<{ success: boolean; message: string }> {
    const { data: { session } } = await (await getSupabase()).auth.getSession();
    if (!session) {
      return { success: false, message: 'প্রথমে লগইন করুন' };
    }

    let pdfUrl = article.pdfUrl || article.pdf_url || null;

    // Never silently wipe a live PDF link: if this save carries no PDF URL,
    // keep the one already stored on the row. Only an explicit detach
    // (opts.allowPdfClear, set by the admin form's "remove PDF" action)
    // may write NULL over an existing value. A brand-new article simply
    // has no existing row, so pdfUrl stays null for it.
    if (!pdfUrl && !opts?.allowPdfClear) {
      try {
        const { data: existing } = await (await getSupabase())
          .from('articles')
          .select('pdf_url')
          .eq('id', article.id)
          .maybeSingle();
        const existingPdfUrl = (existing as { pdf_url?: string | null } | null)?.pdf_url;
        if (existingPdfUrl) {
          pdfUrl = existingPdfUrl;
        }
      } catch {
        // Leave pdfUrl as-is; the upsert below still runs and surfaces errors.
      }
    }

    const { error } = await (await getSupabase()).from('articles').upsert({
      id: article.id,
      data: { ...article, featured: article.featured === true, pdfUrl, pdf_url: pdfUrl },
      is_highlighted: article.featured === true,
      is_published: article.status !== 'draft' && article.isDraft !== true,
      summary: article.summaryBn || article.summary || null,
      category: article.categoryBn || article.category || null,
      author: article.author || null,
      cover_image: article.coverImage || null,
      pdf_url: pdfUrl,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });

    if (error) {
      return { success: false, message: error.message };
    }

    return { success: true, message: 'সেভ হয়েছে' };
  },

  async toggleArticleHighlight(article: Article): Promise<{ success: boolean; message: string }> {
    const updated = { ...article, featured: !article.featured };
    return this.saveArticleToSupabase(updated);
  },

  // --- Supabase Storage Bucket Upload Helpers ---
  async uploadPdfToStorage(file: File, folder: string = 'articles'): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      const { data: { session } } = await (await getSupabase()).auth.getSession();
      if (!session) {
        return { success: false, error: 'প্রথমে লগইন করুন' };
      }

      // Max 30 MB size limit
      const maxBytes = 30 * 1024 * 1024;
      if (file.size > maxBytes) {
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        return { success: false, error: `পিডিএফ ফাইলের আকার ৩০ MB এর বেশি হতে পারবে না (বর্তমান আকার: ${mb} MB)` };
      }

      const fileExt = file.name.split('.').pop() || 'pdf';
      const cleanFileName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filePath = `${folder}/${Date.now()}_${cleanFileName}.${fileExt}`;

      const { error: uploadError } = await (await getSupabase()).storage
        .from('pdfs')
        .upload(filePath, file, {
          cacheControl: '3600',
          contentType: 'application/pdf',
          upsert: true
        });

      if (uploadError) {
        return { success: false, error: uploadError.message };
      }

      const { data: { publicUrl } } = (await getSupabase()).storage
        .from('pdfs')
        .getPublicUrl(filePath);

      return { success: true, url: publicUrl };
    } catch (err: any) {
      return { success: false, error: err?.message || 'পিডিএফ আপলোড করতে সমস্যা হয়েছে' };
    }
  },

  async uploadCoverToStorage(file: File): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      const { data: { session } } = await (await getSupabase()).auth.getSession();
      if (!session) {
        return { success: false, error: 'প্রথমে লগইন করুন' };
      }

      // Max 5 MB size limit
      const maxBytes = 5 * 1024 * 1024;
      if (file.size > maxBytes) {
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        return { success: false, error: `কভার ছবির আকার ৫ MB এর বেশি হতে পারবে না (বর্তমান আকার: ${mb} MB)` };
      }

      const fileExt = file.name.split('.').pop() || 'png';
      const cleanFileName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filePath = `covers/${Date.now()}_${cleanFileName}.${fileExt}`;

      const { error: uploadError } = await (await getSupabase()).storage
        .from('covers')
        .upload(filePath, file, {
          cacheControl: '3600',
          contentType: file.type || 'image/jpeg',
          upsert: true
        });

      if (uploadError) {
        return { success: false, error: uploadError.message };
      }

      const { data: { publicUrl } } = (await getSupabase()).storage
        .from('covers')
        .getPublicUrl(filePath);

      return { success: true, url: publicUrl };
    } catch (err: any) {
      return { success: false, error: err?.message || 'কভার ছবি আপলোড করতে সমস্যা হয়েছে' };
    }
  },

  async saveResourceToSupabase(resource: PdfResource): Promise<{ success: boolean; message: string }> {
    const { data: { session } } = await (await getSupabase()).auth.getSession();
    if (!session) {
      return { success: false, message: 'প্রথমে লগইন করুন' };
    }

    // Never silently wipe a live PDF link: if this save carries no file URL,
    // keep the one already stored on the row (e.g. the edit form was opened
    // from a stale list that had no file URL loaded).
    let resourceToSave = resource;
    if (!resource.pdfFileUrl) {
      try {
        const { data: existing } = await (await getSupabase())
          .from('resources')
          .select('data')
          .eq('id', resource.id)
          .maybeSingle();
        const existingFileUrl = (existing as { data?: { pdfFileUrl?: string } } | null)?.data?.pdfFileUrl;
        if (existingFileUrl) {
          resourceToSave = { ...resource, pdfFileUrl: existingFileUrl };
        }
      } catch {
        // Leave the payload as-is; the upsert below still runs and surfaces errors.
      }
    }

    const { error } = await (await getSupabase()).from('resources').upsert({
      id: resourceToSave.id,
      data: resourceToSave,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });

    if (error) {
      return { success: false, message: error.message };
    }

    return { success: true, message: 'সেভ হয়েছে' };
  },

  async deleteArticleFromSupabase(id: string, pdfUrl?: string, coverImage?: string): Promise<{ success: boolean; message: string }> {
    const { data: { session } } = await (await getSupabase()).auth.getSession();
    if (!session) {
      return { success: false, message: 'প্রথমে লগইন করুন' };
    }

    // 1. Delete associated PDF file from 'pdfs' storage bucket if present
    if (pdfUrl && pdfUrl.trim() !== '') {
      try {
        let filePath: string | null = null;
        const bucketMarker = '/pdfs/';
        const idx = pdfUrl.indexOf(bucketMarker);

        if (idx !== -1) {
          filePath = pdfUrl.substring(idx + bucketMarker.length);
        } else if (!pdfUrl.startsWith('http://') && !pdfUrl.startsWith('https://')) {
          filePath = pdfUrl;
        }

        if (filePath) {
          filePath = filePath.split('?')[0];
          await (await getSupabase()).storage.from('pdfs').remove([filePath]);
        }
      } catch (err: any) {
        devWarn('[StorageService] Notice deleting PDF file:', err?.message);
      }
    }

    // 2. Delete associated cover image from 'covers' storage bucket if present
    if (coverImage && coverImage.includes('/covers/')) {
      try {
        const bucketMarker = '/covers/';
        const idx = coverImage.indexOf(bucketMarker);
        if (idx !== -1) {
          const coverPath = coverImage.substring(idx + bucketMarker.length).split('?')[0];
          await (await getSupabase()).storage.from('covers').remove([coverPath]);
        }
      } catch (err: any) {
        devWarn('[StorageService] Notice deleting cover image:', err?.message);
      }
    }

    // 3. Delete article row from 'articles' database table
    const { error } = await (await getSupabase()).from('articles').delete().eq('id', id);

    if (error) {
      return { success: false, message: error.message };
    }

    return { success: true, message: 'আর্টিকেল ও সম্পর্কিত ফাইল সফলভাবে মুছে ফেলা হয়েছে' };
  },

  async deleteSelectedArticlesFromSupabase(articles: { id: string; pdfUrl?: string }[]): Promise<{ success: boolean; count: number; message: string }> {
    const { data: { session } } = await (await getSupabase()).auth.getSession();
    if (!session) {
      return { success: false, count: 0, message: 'প্রথমে লগইন করুন' };
    }

    if (!articles || articles.length === 0) {
      return { success: false, count: 0, message: 'কোনো আর্টিকেল সিলেক্ট করা হয়নি' };
    }

    const ids = articles.map(a => a.id).filter(Boolean);
    const pdfPaths: string[] = [];

    for (const item of articles) {
      if (item.pdfUrl && item.pdfUrl.trim() !== '') {
        const bucketMarker = '/pdfs/';
        const idx = item.pdfUrl.indexOf(bucketMarker);
        let path: string | null = null;
        if (idx !== -1) {
          path = item.pdfUrl.substring(idx + bucketMarker.length);
        } else if (!item.pdfUrl.startsWith('http://') && !item.pdfUrl.startsWith('https://')) {
          path = item.pdfUrl;
        }
        if (path) {
          pdfPaths.push(path.split('?')[0]);
        }
      }
    }

    if (pdfPaths.length > 0) {
      try {
        await (await getSupabase()).storage.from('pdfs').remove(pdfPaths);
      } catch (err: any) {
        devWarn('[StorageService] Notice during batch PDF removal:', err?.message);
      }
    }

    const { error } = await (await getSupabase()).from('articles').delete().in('id', ids);

    if (error) {
      return { success: false, count: 0, message: error.message };
    }

    return { success: true, count: ids.length, message: `${ids.length}টি নির্বাচিত আর্টিকেল সফলভাবে মুছে ফেলা হয়েছে` };
  },

  async deleteResourceFromSupabase(id: string): Promise<{ success: boolean; message: string }> {
    const { data: { session } } = await (await getSupabase()).auth.getSession();
    if (!session) {
      return { success: false, message: 'প্রথমে লগইন করুন' };
    }

    const { error } = await (await getSupabase()).from('resources').delete().eq('id', id);

    if (error) {
      return { success: false, message: error.message };
    }

    return { success: true, message: 'মুছে ফেলা হয়েছে' };
  },

  // --- Local User Preference Storage Helpers ---

  getBookmarks(): string[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.BOOKMARKS);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  },

  toggleBookmark(id: string): boolean {
    const current = this.getBookmarks();
    let updated: string[];
    let isBookmarked = false;
    if (current.includes(id)) {
      updated = current.filter(item => item !== id);
      isBookmarked = false;
    } else {
      updated = [...current, id];
      isBookmarked = true;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(updated));
    } catch (e) {
      devWarn(e);
    }
    return isBookmarked;
  },

  getCompletedResources(): string[] {
    try {
      const stored = localStorage.getItem('ikl_completed_resources_v1');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  },

  toggleCompletedResource(id: string): boolean {
    const current = this.getCompletedResources();
    let updated: string[];
    let isCompleted = false;
    if (current.includes(id)) {
      updated = current.filter(item => item !== id);
      isCompleted = false;
    } else {
      updated = [...current, id];
      isCompleted = true;
    }
    try {
      localStorage.setItem('ikl_completed_resources_v1', JSON.stringify(updated));
    } catch (e) {
      devWarn(e);
    }
    return isCompleted;
  },

  getLastReadResource(): { id: string; title: string; titleBn: string; timestamp: number } | null {
    try {
      const stored = localStorage.getItem('ikl_last_read_v1');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  },

  setLastReadResource(id: string, title: string, titleBn: string): void {
    try {
      localStorage.setItem('ikl_last_read_v1', JSON.stringify({
        id,
        title,
        titleBn,
        timestamp: Date.now()
      }));
    } catch (e) {
      devWarn(e);
    }
  },

  getTheme(): 'light' | 'sepia' | 'dark' {
    try {
      const theme = localStorage.getItem('ikl_reader_theme');
      if (theme === 'sepia' || theme === 'dark' || theme === 'light') return theme;
    } catch {
      // fallback
    }
    return 'light';
  },

  setTheme(theme: 'light' | 'sepia' | 'dark'): void {
    try {
      localStorage.setItem('ikl_reader_theme', theme);
      if (theme === 'sepia') {
        document.documentElement.setAttribute('data-theme', 'sepia');
        document.documentElement.classList.remove('dark');
      } else if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {
      devWarn(e);
    }
  },

  getFontSize(): 'sm' | 'base' | 'lg' | 'xl' {
    try {
      const size = localStorage.getItem('ikl_reader_font_size');
      if (size === 'sm' || size === 'base' || size === 'lg' || size === 'xl') return size;
    } catch {
      // fallback
    }
    return 'base';
  },

  setFontSize(size: 'sm' | 'base' | 'lg' | 'xl'): void {
    try {
      localStorage.setItem('ikl_reader_font_size', size);
    } catch (e) {
      devWarn(e);
    }
  },

  incrementView(_id: string): void {
    // No-op for views count local save
  },

  incrementDownload(_id: string): void {
    // No-op for downloads count local save
  },

  // --- Visitor analytics (Supabase-backed, degrades silently) ---
  // Counts live in two tables created by
  // supabase/migrations/20261118_visitor_analytics.sql (must be run once in
  // the Supabase SQL Editor — a code deploy cannot create tables/policies).
  // Until that migration is applied every call below fails safely and the
  // UI hides the counts instead of showing a wrong number.

  _getSessionId(): string {
    try {
      const key = 'ikl_session_id_v1';
      let id = sessionStorage.getItem(key);
      if (!id) {
        id = (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        sessionStorage.setItem(key, id);
      }
      return id;
    } catch {
      return `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
  },

  // Record one view of an article, at most once per browser session.
  async recordArticleView(slug: string): Promise<void> {
    if (!slug) return;
    try {
      const flag = `ikl_viewed_${slug}`;
      if (sessionStorage.getItem(flag)) return;
      const { error } = await (await getSupabase())
        .from('article_views')
        .insert({ article_slug: slug, session_id: this._getSessionId() });
      if (error) return; // table/policies not applied yet — stay silent
      sessionStorage.setItem(flag, '1');
    } catch {
      // analytics must never break the article page
    }
  },

  // Total recorded views for one article, or null when unavailable.
  async getArticleViewCount(slug: string): Promise<number | null> {
    if (!slug) return null;
    try {
      const { count, error } = await (await getSupabase())
        .from('article_views')
        .select('*', { count: 'exact', head: true })
        .eq('article_slug', slug);
      if (error) return null;
      return count ?? 0;
    } catch {
      return null;
    }
  },

  // View counts for the given article slugs, keyed by slug (null when unavailable).
  // Each slug is counted with an exact-count query (the same one the article
  // page uses), NOT by fetching all rows and counting client-side: once the
  // table passes PostgREST's 1000-row cap, a full fetch silently drops the
  // newest rows, so the newest articles were badly undercounted on list pages
  // (e.g. 9 shown for an article with 74 real views).
  async getArticleViewCounts(slugs: string[]): Promise<Record<string, number> | null> {
    try {
      // Perf: view counts are decorative card numbers — wait for idle so the
      // count query does not crowd out the JS bundle, fonts
      // and hero image in the critical first seconds.
      await waitForIdle();
      const list = [...new Set((slugs ?? []).filter(Boolean))];
      if (list.length === 0) return {};
      // PERF-3: one batched RPC call (public.article_view_counts) instead of
      // one exact-count query per slug (~20 round trips -> 1). Falls back to
      // per-slug queries if the RPC is unavailable for any reason.
      try {
        const { data, error } = await (await getSupabase()).rpc('article_view_counts', {
          p_slugs: list,
        });
        if (!error && Array.isArray(data)) {
          const counts: Record<string, number> = {};
          for (const row of data as { article_slug: string; view_count: number | string }[]) {
            counts[row.article_slug] = Number(row.view_count) || 0;
          }
          for (const slug of list) {
            if (!(slug in counts)) counts[slug] = 0;
          }
          return counts;
        }
      } catch {
        // fall through to the per-slug queries below
      }
      const entries = await Promise.all(
        list.map(async (slug) => [slug, await this.getArticleViewCount(slug)] as const),
      );
      const counts: Record<string, number> = {};
      for (const [slug, count] of entries) {
        if (count === null) return null;
        counts[slug] = count;
      }
      return counts;
    } catch {
      return null;
    }
  },

  // Record one site visit, at most once per browser session.
  async recordSiteVisit(): Promise<void> {
    try {
      // Perf: analytics insert — wait for idle, like the view counts.
      await waitForIdle();
      if (sessionStorage.getItem('ikl_site_visited_v1')) return;
      const { error } = await (await getSupabase())
        .from('site_visits')
        .insert({ session_id: this._getSessionId() });
      if (error) return; // table/policies not applied yet — stay silent
      sessionStorage.setItem('ikl_site_visited_v1', '1');
    } catch {
      // analytics must never break the page
    }
  },

  // Total recorded site visits, or null when unavailable.
  async getSiteVisitCount(): Promise<number | null> {
    try {
      const { count, error } = await (await getSupabase())
        .from('site_visits')
        .select('*', { count: 'exact', head: true });
      if (error) return null;
      return count ?? 0;
    } catch {
      return null;
    }
  },

  // --- Real PDF download counting (Supabase-backed, degrades silently) ---
  // Counts live in two objects created by
  // supabase/migrations/20261119_pdf_downloads.sql (must be run once in
  // the Supabase SQL Editor — a code deploy cannot create tables/policies).
  // Until that migration is applied every call below fails safely: the
  // download still works and the count line is simply hidden (no wrong
  // numbers shown). One row per (PDF, browser session, day), so repeated
  // clicks in one session can't inflate the number; the displayed count
  // is the number of rows for that PDF's key.
  //
  // The key is the PDF's base file name (see resourceKeyForPdfUrl in
  // utils/pdfUtils): the library copy and the article copy of the same
  // book are two different storage objects, but they share the base
  // name, so every entry point for that book counts together.

  // Record one download of a PDF. Fire-and-forget: callers never await
  // this before opening the file. On a successful insert a window event
  // is dispatched so every visible count line for this PDF refreshes.
  async recordPdfDownload(resourceKey: string): Promise<void> {
    if (!resourceKey) return;
    try {
      const { error } = await (await getSupabase())
        .from('resource_downloads')
        .insert({
          resource_key: resourceKey,
          session_id: this._getSessionId(),
          downloaded_date: todayDateKey()
        });
      if (error) return; // tables/policies not applied yet — stay silent
      try {
        window.dispatchEvent(new CustomEvent('ikl:pdf-download-recorded', { detail: { key: resourceKey } }));
      } catch {
        // event dispatch must never break the download
      }
    } catch {
      // download counting must never break the download
    }
  },

  // Total recorded downloads for one PDF key, or null when unavailable.
  // A count of 0 means the tables exist but nothing has been recorded
  // since counting started — it is a real number, not history.
  async getPdfDownloadCount(resourceKey: string): Promise<number | null> {
    if (!resourceKey) return null;
    try {
      const { data, error } = await (await getSupabase())
        .from('resource_download_counts')
        .select('download_count')
        .eq('resource_key', resourceKey)
        .maybeSingle();
      if (error) return null; // view not created yet — hide the count
      return data ? Number(data.download_count) || 0 : 0;
    } catch {
      return null;
    }
  },

  async getPdfDownloadCounts(resourceKeys: string[]): Promise<Record<string, number>> {
    if (!resourceKeys.length) return {};
    try {
      const { data, error } = await (await getSupabase())
        .from('resource_download_counts')
        .select('resource_key, download_count')
        .in('resource_key', resourceKeys);
      if (error || !data) return {};
      return Object.fromEntries(data.map((r: any) => [r.resource_key, Number(r.download_count) || 0]));
    } catch { return {}; }
  },

  // --- Article "helpful" reactions (degrades silently) ---
  // Counts live in public.article_reaction_counts, created by
  // supabase/migrations/20261120_article_reactions.sql (must be run once
  // in the Supabase SQL Editor — a code deploy cannot create
  // tables/policies). Until that migration is applied every call below
  // fails safely: the button still works from localStorage and the count
  // line is hidden instead of showing a wrong number.
  // A count of 0 means the table exists but nobody has reacted yet.
  async getArticleHelpfulCount(slug: string): Promise<number | null> {
    if (!slug) return null;
    try {
      const { data, error } = await (await getSupabase())
        .from('article_reaction_counts')
        .select('helpful_count')
        .eq('article_slug', slug)
        .maybeSingle();
      if (error) return null; // table not created yet — hide the count
      return data ? Number(data.helpful_count) || 0 : 0;
    } catch {
      return null;
    }
  },

  // Adds 1 to the article's helpful count via the
  // increment_article_helpful RPC and returns the new count, or null
  // when the function is not available yet (SQL not run).
  async incrementArticleHelpful(slug: string): Promise<number | null> {
    if (!slug) return null;
    try {
      const { data, error } = await (await getSupabase()).rpc('increment_article_helpful', { p_slug: slug });
      if (error) return null;
      return typeof data === 'number' ? data : null;
    } catch {
      return null;
    }
  },

  // --- Daily quiz (Supabase-backed, degrades silently) ---
  // Counts live in two tables created by
  // supabase/migrations/20261119_quiz.sql (must be run once in the
  // Supabase SQL Editor — a code deploy cannot create tables/policies).
  // Until that migration is applied every call below fails safely: the
  // quiz still works from the bundled 30 questions and the counts are
  // hidden instead of showing a wrong number.

  // Admin-added questions. tablesReady is false when the quiz tables do
  // not exist yet (so the admin panel can say the SQL must be run first).
  async getQuizQuestions(): Promise<{ questions: QuizQuestion[]; tablesReady: boolean }> {
    try {
      const { data, error } = await (await getSupabase())
        .from('quiz_questions')
        .select('id, topic, question, options, correct_index, explanation')
        .order('id', { ascending: true });
      if (error) return { questions: [], tablesReady: false };
      const questions = (data || [])
        .map((row: any) => ({
          id: `db-${row.id}`,
          topic: String(row.topic || 'সাধারণ'),
          question: String(row.question || ''),
          options: Array.isArray(row.options) ? row.options.map(String) : [],
          correctIndex: Number(row.correct_index) || 0,
          explanation: String(row.explanation || '')
        }))
        .filter((q: QuizQuestion) => q.question && q.options.length === 4);
      return { questions, tablesReady: true };
    } catch {
      return { questions: [], tablesReady: false };
    }
  },

  async saveQuizQuestion(q: Omit<QuizQuestion, 'id'>): Promise<{ success: boolean; message: string }> {
    const { data: { session } } = await (await getSupabase()).auth.getSession();
    if (!session) {
      return { success: false, message: 'প্রথমে লগইন করুন' };
    }

    const { error } = await (await getSupabase()).from('quiz_questions').insert({
      topic: q.topic,
      question: q.question,
      options: q.options,
      correct_index: q.correctIndex,
      explanation: q.explanation
    });

    if (error) {
      return { success: false, message: error.message };
    }

    return { success: true, message: 'প্রশ্ন যোগ হয়েছে' };
  },

  // Record one attempt of a question, at most once per (question, session, day).
  // The UNIQUE constraint is the backstop; the sessionStorage flag avoids a
  // wasted round-trip (and a replay never counts twice).
  async recordQuizAttempt(questionId: string, isCorrect: boolean, dateKey: string): Promise<void> {
    if (!questionId || !dateKey) return;
    try {
      const flag = `ikl_quiz_${dateKey}_${questionId}`;
      if (sessionStorage.getItem(flag)) return;
      const { error } = await (await getSupabase())
        .from('quiz_attempts')
        .insert({
          question_id: questionId,
          session_id: this._getSessionId(),
          is_correct: isCorrect,
          answered_date: dateKey
        });
      if (error) return; // tables/policies not applied yet — stay silent
      sessionStorage.setItem(flag, '1');
    } catch {
      // quiz counting must never break the quiz
    }
  },

  // Today's participation: distinct sessions + per-question correct/total.
  // Returns null when the quiz tables are not set up yet.
  async getTodayQuizStats(questionIds: string[], dateKey: string): Promise<QuizDayStats | null> {
    if (!dateKey) return null;
    try {
      const { data, error } = await (await getSupabase())
        .from('quiz_attempts')
        .select('question_id, session_id, is_correct')
        .eq('answered_date', dateKey)
        .limit(5000);
      if (error || !data) return null;
      const sessions = new Set<string>();
      const perQuestion: Record<string, { correct: number; total: number }> = {};
      for (const qid of questionIds) perQuestion[qid] = { correct: 0, total: 0 };
      for (const row of data as Array<{ question_id: string; session_id: string; is_correct: boolean }>) {
        if (row.session_id) sessions.add(row.session_id);
        if (row.question_id && perQuestion[row.question_id]) {
          perQuestion[row.question_id].total += 1;
          if (row.is_correct) perQuestion[row.question_id].correct += 1;
        }
      }
      return { participants: sessions.size, perQuestion };
    } catch {
      return null;
    }
  },

  exportDatabaseBackup(): string {
    const data = {
      exportVersion: '1.0',
      exportedAt: new Date().toISOString(),
      siteSettings: this.getSyncSettings(),
      resources: this.getSyncResources(),
      articles: this.getSyncArticles()
    };
    return JSON.stringify(data, null, 2);
  },

  importDatabaseBackup(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.resources && Array.isArray(parsed.resources)) {
        parsed.resources.forEach((r: PdfResource) => this.saveResourceToSupabase(r));
      }
      if (parsed.articles && Array.isArray(parsed.articles)) {
        parsed.articles.forEach((a: Article) => this.saveArticleToSupabase(a));
      }
      return true;
    } catch (e) {
      console.error('Failed to import database backup', e);
      return false;
    }
  },

  resetToDefault(): void {
    // Reset user client preferences
  }
};
