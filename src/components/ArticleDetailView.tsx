import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  ArrowLeft, 
  ArrowRight,
  Languages, 
  Clock, 
  Calendar, 
  Share2, 
  Check, 
  BookOpen, 
  Download,
  FileText,
  Copy,
  Globe,
  Sparkles,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Edit3,
  Eye,
  ListTree,
  PenLine
} from 'lucide-react';
import { Article, PdfResource } from '../types';
import { updateSEOMetadata } from '../utils/seo';
import { isHtmlContent, sanitizeHtmlForRender } from '../utils/richText';
import relatedLinksData from '../data/relatedLinks.json';
import { PdfCoverPreview } from './PdfCoverPreview';
import { ArticleReactions } from './ArticleReactions';
import { ArticleBodySkeleton } from './ArticleDetailSkeleton';
import { StorageService } from '../services/storage';
import { hasRealPdfFile, resourceKeyForPdfUrl } from '../utils/pdfUtils';
import { toBengaliNumerals } from '../utils/dateUtils';

// Lucide "Download" icon as inline SVG, for count lines injected into the
// article body DOM (React components cannot render inside
// dangerouslySetInnerHTML). Same paths as the lucide-react Download icon.
const BODY_DOWNLOAD_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';

interface ArticleDetailViewProps {
  article: Article;
  onBack: () => void;
  allResources: PdfResource[];
  onOpenResource: (resource: PdfResource) => void;
  onEditArticle?: (article: Article) => void;
  // True only when a Supabase admin session is active. Admin-only UI
  // (permalink/SEO strip, Edit button) must never render for visitors.
  isAdmin?: boolean;
  lang: 'bn' | 'en';
  // Lets the end-of-article "write for us" box navigate to /submit-article.
  onNavigateUrl?: (url: string) => void;
  // All published articles — used for the "পরের লেখা" (next article) card.
  allArticles?: Article[];
  // Opens another article (used by the "পরের লেখা" card).
  onOpenArticle?: (article: Article) => void;
  // True while the full body is being fetched for an in-app open from a
  // light list row; the body card shows skeleton lines until it lands,
  // instead of the summary-as-body, so the footer does not jump (PERF-2).
  bodyLoading?: boolean;
}

export const ArticleDetailView: React.FC<ArticleDetailViewProps> = ({
  article,
  onBack,
  allResources,
  onOpenResource,
  onEditArticle,
  isAdmin,
  lang,
  onNavigateUrl,
  allArticles,
  onOpenArticle,
  bodyLoading
}) => {
  const [contentLang, setContentLang] = useState<'bn' | 'en'>(lang);
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg'>('base');
  const [copiedLink, setCopiedLink] = useState(false);
  // Bottom "আর্টিকেল শেয়ার করুন" button feedback: idle | shared (native
  // sheet) | copied (link copied) | failed (nothing worked — show the URL
  // so the reader can long-press-copy it manually).
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied' | 'failed'>('idle');
  // Real read count from Supabase (null = analytics tables not set up yet).
  const [viewCount, setViewCount] = useState<number | null>(null);
  // Real download count for this article's attached PDF (null = counting
  // tables not set up yet, so the line stays hidden).
  const [downloadCount, setDownloadCount] = useState<number | null>(null);

  // Download counts for PDF links inside the article body itself. Articles
  // with two or more books (like the NTRCA question bank) have no single
  // attached pdfUrl — their download buttons are <a> links in the body
  // HTML. Keyed by the shared base file name, so the article buttons and
  // the library cards count together. A key is absent until its count
  // loads; a null from the service means the counting tables are not set
  // up yet, so no line is shown for that book.
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [bodyPdfCounts, setBodyPdfCounts] = useState<Record<string, number>>({});

  // The attached PDF's shared count key — the same base file name as the
  // library copy of the same book, so both entry points count together.
  const pdfUrl = article.pdfUrl || (article as any).pdf_url;
  const downloadKey = pdfUrl && hasRealPdfFile(pdfUrl) ? resourceKeyForPdfUrl(pdfUrl) : null;

  // Record one view per browser session and load the total read count.
  useEffect(() => {
    let cancelled = false;
    StorageService.recordArticleView(article.slug).then(() => {
      if (cancelled) return;
      StorageService.getArticleViewCount(article.slug).then((count) => {
        if (!cancelled) setViewCount(count);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [article.slug]);

  // Load the PDF's download count, and refresh it whenever any entry
  // point records a download of this same PDF (article button, cover
  // preview, library card, preview modal — they all share the key).
  useEffect(() => {
    if (!downloadKey) return;
    let cancelled = false;
    const load = () => {
      StorageService.getPdfDownloadCount(downloadKey).then((count) => {
        if (!cancelled && count !== null) setDownloadCount(count);
      });
    };
    load();
    const onRecorded = (e: Event) => {
      const key = (e as CustomEvent<{ key?: string }>).detail?.key;
      if (key === downloadKey) load();
    };
    window.addEventListener('ikl:pdf-download-recorded', onRecorded);
    return () => {
      cancelled = true;
      window.removeEventListener('ikl:pdf-download-recorded', onRecorded);
    };
  }, [downloadKey]);

  // Sync SEO metadata when article opens
  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://islamibankingdiploma-4f7m.vercel.app';
    const canonicalPath = `/diploma/${article.slug}`;

    const coverImg = article.coverImage;
    const ogImage = coverImg 
      ? (coverImg.startsWith('data:') || coverImg.startsWith('http') 
          ? coverImg 
          : `${origin}${coverImg.startsWith('/') ? '' : '/'}${coverImg}`)
      : undefined;

    updateSEOMetadata({
      title: article.title,
      titleBn: article.titleBn,
      description: article.summaryBn || article.summary,
      keywords: article.keywords || article.tags,
      canonicalPath: canonicalPath,
      ogImage: ogImage,
      ogType: 'article',
      author: article.author,
      datePublished: article.publishedDate,
      breadcrumbs: [
        { name: 'হোম', url: '/' },
        { name: 'ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB)', url: '/diploma' },
        { name: article.titleBn || article.title, url: canonicalPath }
      ]
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://islamibankingdiploma-4f7m.vercel.app';
  const fullArticleUrl = `${origin}/diploma/${article.slug}`;

  // Copy text even where navigator.clipboard is missing (in-app browsers
  // such as Facebook/WhatsApp/Gmail WebViews, older Android browsers).
  // Falls back to a hidden textarea + document.execCommand('copy').
  const copyTextRobust = async (text: string): Promise<boolean> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      throw new Error('clipboard unavailable');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextRobust(fullArticleUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Bottom "আর্টিকেল শেয়ার করুন" button: native share sheet first (mobile),
  // then robust copy-link, then a visible failure state with the URL.
  // The old handler only called navigator.clipboard.writeText with no error
  // handling and no feedback on this button, so in browsers without the
  // Clipboard API the tap visibly did nothing.
  const handleShare = async () => {
    const shareTitle = article.titleBn || article.title;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: shareTitle, text: shareTitle, url: fullArticleUrl });
        setShareStatus('shared');
        setTimeout(() => setShareStatus('idle'), 3000);
        return;
      }
    } catch (err) {
      // User dismissed the share sheet — nothing to do.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Any other share error falls through to copy-link.
    }
    const ok = await copyTextRobust(fullArticleUrl);
    setShareStatus(ok ? 'copied' : 'failed');
    if (ok) setTimeout(() => setShareStatus('idle'), 3000);
  };

  const relatedPdfs = allResources.filter(r => 
    article.relatedResourceIds?.includes(r.id)
  );

  const fontSizeClasses = {
    sm: 'text-sm leading-relaxed',
    base: 'text-base leading-relaxed',
    lg: 'text-lg leading-loose'
  };

  // ---- Table of contents + next article (homepage redesign, Phase 3) ----
  // The article's body text in the currently selected language — the same
  // fallback chain the body renderer below uses.
  const rawContent = useMemo(
    () =>
      (contentLang === 'bn' ? article.contentMarkdownBn : article.contentMarkdownEn) ||
      article.contentMarkdownBn ||
      article.contentMarkdownEn ||
      article.summaryBn ||
      article.summary ||
      '',
    [article, contentLang]
  );

  interface TocItem {
    id: string;
    text: string;
    level: 2 | 3;
  }

  // Headings (h2/h3) in document order. HTML content is parsed with
  // DOMParser; Markdown content is scanned the same way the body renderer
  // below splits it (blank-line separated blocks starting with ## / ###).
  const tocItems = useMemo<TocItem[]>(() => {
    if (!rawContent) return [];
    const items: TocItem[] = [];
    if (isHtmlContent(rawContent)) {
      if (typeof DOMParser === 'undefined') return [];
      const doc = new DOMParser().parseFromString(rawContent, 'text/html');
      doc.querySelectorAll('h2, h3').forEach((el) => {
        const text = (el.textContent || '').trim();
        if (!text) return;
        items.push({
          id: el.getAttribute('id') || `toc-${items.length}`,
          text,
          level: el.tagName === 'H2' ? 2 : 3,
        });
      });
    } else {
      rawContent.split(/\n\s*\n/).forEach((block) => {
        const trimmed = block.trim();
        if (trimmed.startsWith('## ')) {
          items.push({ id: `toc-${items.length}`, text: trimmed.slice(3).trim(), level: 2 });
        } else if (trimmed.startsWith('### ')) {
          items.push({ id: `toc-${items.length}`, text: trimmed.slice(4).trim(), level: 3 });
        }
      });
    }
    return items;
  }, [rawContent]);

  // HTML content with the TOC ids injected into its h2/h3 tags, in the same
  // document order the headings were extracted. A heading that already
  // carries an id keeps it — the extracted tocItems id matches it.
  const htmlWithTocIds = useMemo(() => {
    if (!isHtmlContent(rawContent) || tocItems.length === 0) return rawContent;
    let idx = -1;
    return rawContent.replace(/<(h[23])(\s[^>]*)?>/gi, (match, tag, attrs) => {
      idx += 1;
      if (idx >= tocItems.length) return match;
      if (attrs && /id\s*=/.test(attrs)) return match;
      return `<${tag}${attrs || ''} id="${tocItems[idx].id}">`;
    });
  }, [rawContent, tocItems]);

  // Body PDF links: record a download when a visitor clicks a PDF link
  // inside the article body, and load each book's real count. The click
  // is fire-and-forget — the link opens immediately, never waits for the
  // recording. Only links to real PDF files are touched; every other
  // link in the body is left alone.
  useEffect(() => {
    if (bodyLoading) return;
    const root = bodyRef.current;
    if (!root || !isHtmlContent(rawContent)) return;
    let cancelled = false;
    const links = Array.from(root.querySelectorAll('a[href]'))
      .map((el) => {
        const href = el.getAttribute('href') || '';
        if (!hasRealPdfFile(href) || !/\.pdf([?#]|$)/i.test(href)) return null;
        const key = resourceKeyForPdfUrl(href);
        return key ? { el: el as HTMLAnchorElement, key } : null;
      })
      .filter((x): x is { el: HTMLAnchorElement; key: string } => x !== null);
    // One listener and one count per book, even if a link repeats.
    const seen = new Set<string>();
    const unique = links.filter(({ key }) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const load = (key: string) => {
      StorageService.getPdfDownloadCount(key).then((count) => {
        if (!cancelled && count !== null) {
          setBodyPdfCounts((prev) => (prev[key] === count ? prev : { ...prev, [key]: count }));
        }
      });
    };
    unique.forEach(({ key }) => load(key));
    const handlers = unique.map(({ el, key }) => {
      const onClick = () => {
        StorageService.recordPdfDownload(key);
      };
      el.addEventListener('click', onClick);
      return { el, onClick };
    });
    const onRecorded = (e: Event) => {
      const key = (e as CustomEvent<{ key?: string }>).detail?.key;
      if (key && seen.has(key)) load(key);
    };
    window.addEventListener('ikl:pdf-download-recorded', onRecorded);
    return () => {
      cancelled = true;
      handlers.forEach(({ el, onClick }) => el.removeEventListener('click', onClick));
      window.removeEventListener('ikl:pdf-download-recorded', onRecorded);
    };
  }, [htmlWithTocIds, bodyLoading, article.slug]);

  // Show each body PDF's count line directly under its download button.
  // The buttons live inside dangerouslySetInnerHTML, so the lines are
  // injected as DOM siblings (marked .ikl-body-download-count) and
  // removed on cleanup — React never owns them.
  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    root.querySelectorAll('.ikl-body-download-count').forEach((n) => n.remove());
    Object.entries(bodyPdfCounts).forEach(([key, count]) => {
      const link = Array.from(root.querySelectorAll('a[href]')).find((el) => {
        const href = el.getAttribute('href') || '';
        return hasRealPdfFile(href) && resourceKeyForPdfUrl(href) === key;
      });
      if (!link) return;
      const line = document.createElement('span');
      line.className =
        'ikl-body-download-count flex items-center justify-center gap-1 text-xs text-emerald-800 font-semibold mt-1';
      line.innerHTML = `${BODY_DOWNLOAD_ICON_SVG}<span>${
        lang === 'bn' ? `${toBengaliNumerals(count)} বার ডাউনলোড হয়েছে` : `${count} downloads`
      }</span>`;
      link.insertAdjacentElement('afterend', line);
    });
  }, [bodyPdfCounts, htmlWithTocIds, lang]);

  // TOC state: open on desktop, folded on mobile (matches the demo's
  // "mobile-এ ভাঁজ করা থাকে" copy). The current section is highlighted as
  // the reader scrolls (IntersectionObserver on the heading elements).
  const [tocOpen, setTocOpen] = useState<boolean>(
    () => typeof window === 'undefined' || window.innerWidth >= 1024
  );
  const [activeTocId, setActiveTocId] = useState<string | null>(null);

  useEffect(() => {
    if (tocItems.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveTocId(entry.target.id);
        });
      },
      { rootMargin: '-80px 0px -70% 0px' }
    );
    tocItems.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [tocItems]);

  // Next article: the newest other published article in the same
  // menuCategory; when that pool is empty, the same display category
  // (older posts carry no menuCategory flag, and some menuCategories
  // hold only one article). Null when there is genuinely nothing next.
  const nextArticle = useMemo(() => {
    if (!allArticles || allArticles.length < 2) return null;
    const others = allArticles.filter(
      (a) => a.status !== 'draft' && !a.isDraft && a.slug !== article.slug
    );
    const byDateDesc = (a: Article, b: Article) => {
      const dateA = a.publishedAt || a.publishedDate || '';
      const dateB = b.publishedAt || b.publishedDate || '';
      return dateB.localeCompare(dateA);
    };
    let pool = article.menuCategory
      ? others.filter((a) => a.menuCategory === article.menuCategory)
      : others.filter((a) => a.category === article.category);
    if (pool.length === 0 && article.menuCategory) {
      pool = others.filter((a) => a.category === article.category);
    }
    return pool.length > 0 ? [...pool].sort(byDateDesc)[0] : null;
  }, [allArticles, article]);

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 font-bengali">
      {/* 1. SEO Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex items-center flex-wrap gap-1.5 text-xs text-stone-500">
          <li>
            <button 
              onClick={onBack} 
              className="hover:text-emerald-800 transition-colors"
            >
              হোম
            </button>
          </li>
          <li><ChevronRight className="w-3.5 h-3.5 text-stone-400" /></li>
          <li>
            <button 
              onClick={onBack} 
              className="hover:text-emerald-800 transition-colors"
            >
              ডিপ্লোমা ইন ইসলামিক ব্যাংকিং
            </button>
          </li>
          <li><ChevronRight className="w-3.5 h-3.5 text-stone-400" /></li>
          <li className="font-semibold text-emerald-900 truncate max-w-xs sm:max-w-md">
            {article.titleBn}
          </li>
        </ol>
      </nav>

      {/* 2. Permalink strip — ADMIN ONLY.
          Visitors see only a plain copy-link button below; the permanent-URL
          display, the "Google Search Ready" SEO badge and the Edit button
          must never render for logged-out visitors. */}
      {isAdmin ? (
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-4 py-2.5 mb-6 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Globe className="w-4 h-4 text-emerald-800 shrink-0" />
            <span className="font-semibold text-emerald-950 shrink-0">স্থায়ী লিংক:</span>
            <span className="font-mono text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-200 truncate max-w-full text-[11px]">
              {fullArticleUrl}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-800 text-white text-[10px] font-bold rounded-full">
              <Check className="w-3 h-3" />
              <span>Google Search Ready</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-emerald-100 text-emerald-900 rounded-lg border border-emerald-300 font-semibold transition-colors text-xs"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'কপি হয়েছে!' : 'লিংক কপি'}</span>
            </button>

            {onEditArticle && (
              <button
                onClick={() => onEditArticle(article)}
                className="flex items-center gap-1 px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold"
                title={lang === 'bn' ? 'লেখাটি সম্পাদনা করুন' : 'Edit Article'}
                aria-label={lang === 'bn' ? 'লেখাটি সম্পাদনা করুন' : 'Edit Article'}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>এডিট</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex justify-end mb-6">
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-900 rounded-lg border border-stone-200 font-semibold transition-colors text-xs shadow-2xs"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'কপি হয়েছে!' : 'লিংক কপি'}</span>
          </button>
        </div>
      )}

      {/* 3. Hero — CSS gradient panel (the cover image was removed 4 Dec 2026:
          the SVG's header + category pill were clipped by object-cover on
          narrow screens. Same green as the old covers, never clips, no image
          to load. Shown for every article, with or without a cover file.) */}
      <div className="relative rounded-2xl overflow-hidden mb-6 shadow-md max-h-[380px] h-64 sm:h-80 bg-[linear-gradient(135deg,#0B3D22_0%,#14532D_55%,#0A2E1B_100%)] ring-1 ring-[#D4AF37]/40">
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/30 to-transparent" />
        
        <div className="absolute bottom-5 left-5 right-5 text-white">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="bg-emerald-800 text-amber-200 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              {contentLang === 'bn' ? article.categoryBn : article.category}
            </span>
            {article.featured === true && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#D4AF37] text-[#0f3d20] shadow-sm">
                ★ {contentLang === 'bn' ? 'হাইলাইটেড' : 'Featured'}
              </span>
            )}
            {(article.publishedAt || article.publishedDate) && (
              <span className="flex items-center gap-1 text-stone-200 text-xs">
                <Calendar className="w-3.5 h-3.5" />
                <span>{article.publishedAt || article.publishedDate}</span>
              </span>
            )}
            {article.readTime && (
              <span className="flex items-center gap-1 text-stone-200 text-xs">
                <Clock className="w-3.5 h-3.5" />
                <span>{article.readTime}</span>
              </span>
            )}
            <span className="text-stone-300 text-xs font-mono">
              /{article.slug}
            </span>
          </div>
          <h1 className="text-xl sm:text-3xl font-bold leading-tight font-bengali">
            {contentLang === 'bn' ? article.titleBn : article.title}
          </h1>
        </div>
      </div>

      {/* (The old no-cover text header was removed with the image hero —
          every article now gets the same gradient hero above, read time
          included.) */}

      {/* 5. Author byline & Reading tools toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-stone-200 mb-6 bg-white p-4 rounded-xl border border-stone-100 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold text-base shadow-2xs">
            {(article.author || 'লেখক').charAt(0)}
          </div>
          <div>
            <div className="font-bold text-stone-900 text-sm">{article.author || 'Admin'}</div>
            {article.authorDesignation && (
              <div className="text-xs text-stone-500">{article.authorDesignation}</div>
            )}
          </div>
          {/* Real read count from Supabase (hidden until analytics is set up) */}
          {viewCount !== null && (
            <span className="flex items-center gap-1 text-xs text-stone-500 border-l border-stone-200 pl-3">
              <Eye className="w-3.5 h-3.5 text-emerald-700" />
              <span>{viewCount} {lang === 'bn' ? 'বার পড়া হয়েছে' : 'reads'}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Language toggle */}
          <button
            onClick={() => setContentLang(contentLang === 'bn' ? 'en' : 'bn')}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white hover:bg-emerald-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{contentLang === 'bn' ? 'Read in English' : 'বাংলায় পড়ুন'}</span>
          </button>

          {/* Font size */}
          <div className="flex items-center bg-stone-100 rounded-lg p-0.5 text-xs text-stone-700 font-semibold">
            <button
              onClick={() => setFontSize('sm')}
              className={`px-2 py-1 rounded cursor-pointer ${fontSize === 'sm' ? 'bg-white shadow-xs text-emerald-900' : 'hover:text-stone-900'}`}
              title={lang === 'bn' ? 'ছোট লেখা' : 'Small text'}
              aria-label={lang === 'bn' ? 'ছোট লেখা' : 'Small text'}
            >
              A-
            </button>
            <button
              onClick={() => setFontSize('base')}
              className={`px-2 py-1 rounded cursor-pointer ${fontSize === 'base' ? 'bg-white shadow-xs text-emerald-900' : 'hover:text-stone-900'}`}
              title={lang === 'bn' ? 'সাধারণ লেখা' : 'Normal text'}
              aria-label={lang === 'bn' ? 'সাধারণ লেখা' : 'Normal text'}
            >
              A
            </button>
            <button
              onClick={() => setFontSize('lg')}
              className={`px-2 py-1 rounded cursor-pointer ${fontSize === 'lg' ? 'bg-white shadow-xs text-emerald-900' : 'hover:text-stone-900'}`}
              title={lang === 'bn' ? 'বড় লেখা' : 'Large text'}
              aria-label={lang === 'bn' ? 'বড় লেখা' : 'Large text'}
            >
              A+
            </button>
          </div>
        </div>
      </div>

      {/* 6. Summary Callout Box */}
      {(article.summaryBn || article.summary) && (
        <div className="p-4 bg-amber-50/70 border-l-4 border-amber-500 rounded-r-xl mb-6 text-stone-800 text-xs sm:text-sm leading-relaxed">
          <div className="font-bold text-amber-900 mb-1 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>সংক্ষিপ্ত সারসংক্ষেপ ও পরীক্ষার মূল পয়েন্ট:</span>
          </div>
          <p className="font-bengali">
            {contentLang === 'bn' ? (article.summaryBn || article.summary) : (article.summary || article.summaryBn)}
          </p>
        </div>
      )}

      {/* 6b. Table of contents — from the article's h2/h3 headings. Real
          anchor links (not a mock list); folded on mobile, open on desktop;
          the current section is highlighted as the reader scrolls. */}
      {tocItems.length >= 2 && (
        <div className="mb-6 bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <button
            onClick={() => setTocOpen(!tocOpen)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-stone-50/60 transition-colors cursor-pointer"
            aria-expanded={tocOpen}
            aria-controls="article-toc"
          >
            <span className="flex items-center gap-2 font-bold text-sm text-stone-900">
              <ListTree className="w-4 h-4 text-[#047857]" />
              <span>এই লেখায় যা আছে</span>
            </span>
            <ChevronDown className={`w-4 h-4 transition-transform ${tocOpen ? 'rotate-180 text-emerald-700' : 'text-stone-400'}`} />
          </button>
          {tocOpen && (
            <ol id="article-toc" className="px-4 pb-3 space-y-1">
              {tocItems.map((item, i) => (
                <li key={item.id} className={item.level === 3 ? 'pl-5' : ''}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`block text-xs sm:text-sm leading-relaxed py-1 px-2 rounded-lg transition-colors ${
                      activeTocId === item.id
                        ? 'bg-emerald-50 text-emerald-900 font-bold'
                        : 'text-stone-600 hover:text-emerald-900 hover:bg-stone-50'
                    }`}
                  >
                    {`${toBengaliNumerals(i + 1)}. ${item.text}`}
                  </a>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* 7. Full Article Text with HTML WYSIWYG & Legacy Markdown support */}
      <div className={`text-stone-800 ${fontSizeClasses[fontSize]} font-bengali bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xs`}>
        {bodyLoading ? (
          <ArticleBodySkeleton />
        ) : (() => {
          let headingIdx = -1;

          if (isHtmlContent(rawContent)) {
            return (
              <div
                ref={bodyRef}
                className="article-html-content text-stone-800"
                dangerouslySetInnerHTML={{ __html: sanitizeHtmlForRender(htmlWithTocIds) }}
              />
            );
          }

          return (
            <div className="space-y-5">
              {rawContent.split('\n\n').map((paragraph, idx) => {
                if (!paragraph.trim()) return null;

                if (paragraph.startsWith('## ')) {
                  headingIdx += 1;
                  return (
                    <h2 key={idx} id={tocItems[headingIdx]?.id} className="text-xl sm:text-2xl font-bold text-stone-900 mt-8 mb-3 pb-2 border-b border-stone-100 flex items-center gap-2 scroll-mt-20">
                      <span className="w-2 h-5 bg-emerald-800 rounded-full inline-block"></span>
                      <span>{paragraph.replace('## ', '')}</span>
                    </h2>
                  );
                }
                if (paragraph.startsWith('### ')) {
                  headingIdx += 1;
                  return (
                    <h3 key={idx} id={tocItems[headingIdx]?.id} className="text-lg font-bold text-stone-900 mt-5 mb-2 text-emerald-950 scroll-mt-20">
                      {paragraph.replace('### ', '')}
                    </h3>
                  );
                }
                if (paragraph.startsWith('> ')) {
                  return (
                    <blockquote key={idx} className="p-4 bg-emerald-50 border-l-4 border-emerald-800 italic text-stone-900 my-4 rounded-r-xl font-arabic text-base sm:text-lg">
                      {paragraph.split('\n').map((line) => line.replace(/^>\s?/, '')).join('\n')}
                    </blockquote>
                  );
                }
                if (paragraph.startsWith('---')) {
                  return <hr key={idx} className="border-t border-stone-200 my-6" />;
                }
                if (paragraph.startsWith('**প্রশ্ন:**') || paragraph.startsWith('**প্রশ্ন:')) {
                  return (
                    <div key={idx} className="p-4 bg-stone-50 border border-stone-200 rounded-xl my-4 space-y-2">
                      <div className="font-bold text-emerald-900">{paragraph}</div>
                    </div>
                  );
                }
                if (paragraph.startsWith('- ') || paragraph.startsWith('১. ') || paragraph.startsWith('1. ')) {
                  return (
                    <div key={idx} className="pl-2 space-y-1.5 my-3">
                      {paragraph.split('\n').map((line, li) => (
                        <div key={li} className="flex items-start gap-2 text-stone-800">
                          <span className="text-emerald-700 font-bold mt-0.5">•</span>
                          <span className="flex-1 leading-relaxed">{line.replace(/^[-•]\s*/, '').replace(/^\d+\.\s*/, '')}</span>
                        </div>
                      ))}
                    </div>
                  );
                }
                return (
                  <p key={idx} className="leading-relaxed whitespace-pre-line text-stone-800">
                    {paragraph}
                  </p>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* "Was this helpful?" reaction — directly under the article body,
          before the attached PDF. Degrades gracefully until the reactions
          SQL is run (button works from localStorage, count hidden). */}
      <ArticleReactions slug={article.slug} lang={lang} />

      {/* Attached PDF Resource — placed AFTER the body text so visitors
          read the article first, then see the PDF with an inline preview. */}
      {(article.pdfUrl || (article as any).pdf_url) && (
        <div className="mt-8 p-4 bg-emerald-50 border border-emerald-200 rounded-xl shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-800 text-white flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-emerald-950 text-sm">
                  সংযুক্ত প্রামাণ্য পিডিএফ নোট (Attached PDF Document)
                </div>
                <div className="text-xs text-emerald-800">
                  এই আর্টিকেলের মূল রেফারেন্স ও পূর্ণাঙ্গ নোট Supabase ক্লাউড স্টোরেজে সংরক্ষিত রয়েছে।
                </div>
                {/* Real download count — same number as the library card
                    for this PDF (hidden until counting is set up). */}
                {downloadCount !== null && downloadKey && (
                  <div className="flex items-center gap-1 text-xs text-emerald-800 font-semibold mt-1">
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'bn'
                        ? `${toBengaliNumerals(downloadCount)} বার ডাউনলোড হয়েছে`
                        : `${downloadCount} downloads`}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <a
              href={article.pdfUrl || (article as any).pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                // Record one real download, fire-and-forget — the PDF
                // opens immediately, never waits for the recording.
                if (downloadKey) {
                  StorageService.recordPdfDownload(downloadKey);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>পিডিএফ পড়ুন ও ডাউনলোড করুন</span>
              <ExternalLink className="w-3.5 h-3.5 ml-0.5" />
            </a>
          </div>

          {/* Inline preview — static cover/first-page images rendered
              from the real PDF (see PdfCoverPreview). No iframe and no
              external viewer: a direct-PDF iframe shows only a filename +
              "Open" button on Android Chrome, and the Google Docs viewer
              refused to connect and rendered a blank frame. Tapping the
              cover opens the full PDF in a new tab. */}
          <PdfCoverPreview
            pdfUrl={article.pdfUrl || (article as any).pdf_url}
            title={contentLang === 'bn' ? (article.titleBn || article.title) : article.title}
            lang={contentLang}
          />
          <p className="text-[11px] text-emerald-800/80 mt-2">
            পুরো PDF পড়তে উপরের বাটনে ক্লিক করুন, অথবা প্রিভিউ ছবিতে ট্যাপ করুন।
          </p>
        </div>
      )}

      {/* 8. Keywords & Tags — REMOVED 4 Dec 2026: the visible "এসইও কি-ওয়ার্ড"
          list showed the SEO machinery to readers and looked like keyword
          stuffing (Google has ignored visible keyword lists for years —
          keywords work in the title, headings and body, not in a pill box).
          The keywords/tags still live in the article data and in the
          Article JSON-LD (see keywords at the top of this file). */}

      {/* 9. Related Downloadable Past Exam PDF Materials */}
      {relatedPdfs.length > 0 && (
        <div className="mt-8 pt-6 border-t border-stone-200">
          <h3 className="text-lg font-bold text-stone-900 mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-800" />
            <span>সম্পর্কিত বিগত প্রশ্ন ও মডেল সমাধান (PDF Downloads)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {relatedPdfs.map(res => (
              <div 
                key={res.id} 
                className="p-4 bg-white rounded-xl border border-stone-200 shadow-xs hover:border-emerald-600 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="text-[11px] font-semibold text-emerald-800 mb-1">
                    {res.examYear} · {res.course} · {res.sessionBangla || res.examSession}
                  </div>
                  <h4 className="text-xs font-bold text-stone-900 line-clamp-2 mb-2">
                    {lang === 'bn' ? res.titleBn : res.title}
                  </h4>
                  <p className="text-[11px] text-stone-500 line-clamp-2 mb-3">
                    {lang === 'bn' ? res.descriptionBn : res.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs">
                  <button
                    onClick={() => onOpenResource(res)}
                    className="text-emerald-800 font-bold hover:underline flex items-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>পিডিএফ প্রিভিউ দেখুন</span>
                  </button>
                  <span className="text-[11px] text-stone-400 font-mono">
                    {res.fileSize}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9a. আরও পড়ুন — related reading links (internal linking for SEO).
          Real <a href> anchors (not SPA navigation) so crawlers see them too;
          the same links are served to Googlebot in api/og.js. Shown only for
          articles that have entries in src/data/relatedLinks.json. */}
      {(() => {
        const links = (
          relatedLinksData.articleLinks as Record<
            string,
            { url: string; labelBn: string; labelEn: string }[]
          >
        )[article.slug];
        if (!links || links.length === 0) return null;
        return (
          <div className="mt-8 p-5 rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-br from-emerald-50 via-white to-amber-50 shadow-xs">
            <h3 className="text-base font-bold text-[#14532D] flex items-center gap-2 font-bengali">
              <BookOpen className="w-5 h-5 text-[#D4AF37]" />
              <span>{lang === 'bn' ? 'আরও পড়ুন' : 'Read more'}</span>
            </h3>
            <ul className="mt-3 space-y-2">
              {links.map((link) => (
                <li key={link.url}>
                  <a
                    href={link.url}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-600 hover:underline"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                    <span>{lang === 'bn' ? link.labelBn : link.labelEn}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        );
      })()}

      {/* 9b. Write for Us — invite readers to contribute on this topic.
          Sits at the end of every article, above the back/share buttons. */}
      <div className="mt-8 p-5 rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-br from-emerald-50 via-white to-amber-50 shadow-xs">
        <h3 className="text-base font-bold text-[#14532D] flex items-center gap-2 font-bengali">
          <PenLine className="w-5 h-5 text-[#D4AF37]" />
          <span>{lang === 'bn' ? 'এই বিষয়ে আপনিও লিখুন' : 'Write on this topic too'}</span>
        </h3>
        <p className="text-xs text-stone-600 mt-1.5 leading-relaxed font-bengali">
          {lang === 'bn'
            ? 'DIB, JAIBB/DAIBB, ইসলামী ব্যাংকিং বা ইসলামী অর্থনীতি নিয়ে আপনার লেখা এই সাইটে প্রকাশ করা হয় — প্রকাশিত লেখায় আপনার নাম লেখক হিসেবে থাকবে।'
            : 'Write about DIB, JAIBB/DAIBB, Islamic banking or Islamic economics and get published here — with your name as the author.'}
        </p>
        <button
          onClick={() => onNavigateUrl?.('/submit-article')}
          className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-[#D4AF37] hover:bg-[#c9a227] text-[#14532D] text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <PenLine className="w-4 h-4" />
          <span>{lang === 'bn' ? 'লেখা পাঠান' : 'Submit your writing'}</span>
        </button>
      </div>

      {/* 9c. Next article — the newest other article in the same category. */}
      {nextArticle && onOpenArticle && (
        <div className="mt-8 p-5 rounded-2xl border-2 border-[#D4AF37]/60 bg-amber-50/60 shadow-xs">
          <div className="text-xs font-bold text-[#047857] uppercase tracking-wider mb-1">
            {lang === 'bn' ? 'পরের লেখা' : 'Next Article'}
          </div>
          <h3 className="text-base font-bold text-stone-900 leading-snug">
            {lang === 'bn' ? (nextArticle.titleBn || nextArticle.title) : (nextArticle.title || nextArticle.titleBn)}
          </h3>
          <p className="text-xs text-stone-500 mt-1">
            {lang === 'bn' ? nextArticle.categoryBn : nextArticle.category}
          </p>
          <button
            onClick={() => onOpenArticle(nextArticle)}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532D] hover:bg-[#0b3d20] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <span>{lang === 'bn' ? 'পড়ুন' : 'Read'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 10. Back button bottom */}
      <div className="mt-8 pt-6 border-t border-stone-200 flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-xl transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>তালিকায় ফিরে যান</span>
        </button>

        <button
          onClick={handleShare}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
        >
          {shareStatus === 'shared' || shareStatus === 'copied' ? (
            <Check className="w-4 h-4" />
          ) : (
            <Share2 className="w-4 h-4" />
          )}
          <span>
            {shareStatus === 'shared'
              ? 'শেয়ার হয়েছে!'
              : shareStatus === 'copied'
                ? 'লিংক কপি হয়েছে!'
                : shareStatus === 'failed'
                  ? 'লিংক কপি হয়নি'
                  : 'আর্টিকেল শেয়ার করুন'}
          </span>
        </button>
      </div>

      {/* Shown only when neither the share sheet nor copying worked
          (e.g. a restricted in-app browser): the reader can long-press
          the URL below to copy it by hand. */}
      {shareStatus === 'failed' && (
        <p className="mt-3 text-xs text-stone-600 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          এই ব্রাউজারে স্বয়ংক্রিয় কপি হয়নি — নিচের লিংকটি চেপে ধরে কপি করুন:
          <span className="block mt-1 font-mono break-all select-all text-emerald-900">{fullArticleUrl}</span>
        </p>
      )}
    </article>
  );
};
