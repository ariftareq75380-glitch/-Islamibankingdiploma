import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { 
  PdfResource, 
  Article, 
  ActiveTab, 
  SiteSettings 
} from './types';
import { StorageService } from './services/storage';

// Components
import { Navbar } from './components/Navbar';
import { PrayerAndDateStrip } from './components/PrayerAndDateStrip';
import { HeroSection } from './components/HeroSection';
// HIDDEN 10 Dec 2026 — homepage declutter; restore with the section:
// import { CategoryArticleSection } from './components/CategoryArticleSection';
// HIDDEN 10 Dec 2026 — homepage declutter; restore with the section:
// import { HomeLinkBlock } from './components/HomeLinkBlock';
import PrayerTimesHomeCard from './components/PrayerTimesHomeCard';
// HIDDEN 10 Dec 2026 — homepage declutter; restore with the section:
// import { IslamicNamesHomeSection } from './components/IslamicNamesHomeSection';
// HIDDEN 10 Dec 2026 — homepage declutter; restore with the section:
// import { HajjUmrahHomeSection } from './components/HajjUmrahHomeSection';
import { getDistrict, isPrayerDistrictId } from './utils/ramadanTimes';
import { getDuaIndexBySlug, isDuaSlug } from './data/duaIndex';
import { getBisoyTopicIndexBySlug, isBisoyTopicSlug } from './data/bisoyTopicIndex';
// Slim route/SEO metadata only — the full names/hajj/exam/medha JSON
// stays in the lazily loaded page chunks (see scripts/sync-route-meta.mjs).
import {
  resolveNamesRoute,
  namesRouteTitle,
  namesRouteDescription,
  namesRouteCanonicalPath,
  HAJJ_HUB_TITLE,
  HAJJ_HUB_DESCRIPTION,
  getHajjStepMetaBySlug,
  isHajjStepSlug,
  hajjStepTitle,
  hajjStepDescription,
  hajjStepCanonicalPath,
  getExamMetaBySlug,
  isExamSlug,
  getMedhaBookMetaBySlug,
  isMedhaSlug,
} from './data/routeMeta';
import { getSubjectByCode, isSubjectCode } from './data/subjects';
import { hasRealPdfFile } from './utils/pdfUtils';
import { toBengaliNumerals } from './utils/dateUtils';
import { ArticleDetailSkeleton } from './components/ArticleDetailSkeleton';
import { Footer } from './components/Footer';

// Lazily loaded: these are only shown on demand (admin panel, editor,
// modals, tab views), so their code stays out of the initial bundle
// every visitor downloads. The admin/editor path alone pulls in the
// TipTap/ProseMirror editor (~1 MB of library code), so keeping it out
// of the first load is the biggest single INP / total-blocking-time win.
// All of them are named exports, hence the .then(m => ({ default: ... }))
// wrappers. Each renders behind a Suspense boundary below.
const ZakatCalculator = lazy(() => import('./components/ZakatCalculator').then((m) => ({ default: m.ZakatCalculator })));
const NamazSomoyPage = lazy(() => import('./components/NamazSomoyPage'));
const DuaLibraryPage = lazy(() => import('./components/DuaLibraryPage'));
const IslamicNamesPage = lazy(() => import('./components/IslamicNamesPage'));
const HajjUmrahPage = lazy(() => import('./components/HajjUmrahPage'));
const DailyHadithPage = lazy(() => import('./components/DailyHadithPage'));
const BisoyHadithPage = lazy(() => import('./components/BisoyHadithPage'));
const ExamHubPage = lazy(() => import('./components/ExamHubPage').then((m) => ({ default: m.ExamHubPage })));
const MedhaPage = lazy(() => import('./components/MedhaPage').then((m) => ({ default: m.MedhaPage })));
const ExamPage = lazy(() => import('./components/ExamPage').then((m) => ({ default: m.ExamPage })));
const RamadanCalendarPage = lazy(() => import('./components/RamadanCalendarPage'));
const PracticeMockTest = lazy(() => import('./components/PracticeMockTest').then((m) => ({ default: m.PracticeMockTest })));
const BookmarksView = lazy(() => import('./components/BookmarksView').then((m) => ({ default: m.BookmarksView })));
const PdfViewerModal = lazy(() => import('./components/PdfViewerModal').then((m) => ({ default: m.PdfViewerModal })));
const ContentEditorModal = lazy(() => import('./components/ContentEditorModal').then((m) => ({ default: m.ContentEditorModal })));
const AdminPanel = lazy(() => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })));
const WordPressArchitectureModal = lazy(() => import('./components/WordPressArchitectureModal').then((m) => ({ default: m.WordPressArchitectureModal })));
const InformationalPages = lazy(() => import('./components/InformationalPages').then((m) => ({ default: m.InformationalPages })));
const IslamicCalendarModal = lazy(() => import('./components/IslamicCalendarModal').then((m) => ({ default: m.IslamicCalendarModal })));
const PrayerTimesModal = lazy(() => import('./components/PrayerTimesModal').then((m) => ({ default: m.PrayerTimesModal })));

// Route-only views, lazy for the same reason: the article reader, the
// articles list, subject hubs, FAQ and quiz are never on the homepage's
// first paint, so their code stays out of the initial bundle (PageSpeed
// mobile LCP/INP, Dec 2026). ArticleDetailView also pulls the related
// article/cover helpers; FaqSection pulls faq.json + subjectFaqs.
// Below-the-fold homepage sections + PDF-library-only views, lazy so the
// first paint (prayer card + hero/search) does not wait on their code
// (owner reported slow homepage load, 12 Dec 2026). Each renders behind
// its own Suspense boundary with a fixed-height placeholder below.
const MedhaHomeSection = lazy(() => import('./components/MedhaHomeSection').then((m) => ({ default: m.MedhaHomeSection })));
const SubjectCardsSection = lazy(() => import('./components/SubjectCardsSection').then((m) => ({ default: m.SubjectCardsSection })));
const DuaHomeSection = lazy(() => import('./components/DuaHomeSection').then((m) => ({ default: m.DuaHomeSection })));
const HadithHomeSection = lazy(() => import('./components/HadithHomeSection').then((m) => ({ default: m.HadithHomeSection })));
const HighlightedArticlesSection = lazy(() => import('./components/HomeArticleSections').then((m) => ({ default: m.HighlightedArticlesSection })));
const JobCircularsHomeSection = lazy(() => import('./components/JobCircularsSection').then((m) => ({ default: m.JobCircularsHomeSection })));
const JobCircularsPage = lazy(() => import('./components/JobCircularsSection').then((m) => ({ default: m.JobCircularsPage })));
const EducationNewsPage = lazy(() => import('./components/EducationNewsSection').then((m) => ({ default: m.EducationNewsPage })));
const WriteForUsBanner = lazy(() => import('./components/WriteForUsBanner').then((m) => ({ default: m.WriteForUsBanner })));
const DeenQissaBanner = lazy(() => import('./components/DeenQissaBanner').then((m) => ({ default: m.DeenQissaBanner })));
const DiplomaExamSection = lazy(() => import('./components/DiplomaExamSection').then((m) => ({ default: m.DiplomaExamSection })));
const ResourceFilters = lazy(() => import('./components/ResourceFilters').then((m) => ({ default: m.ResourceFilters })));
const PdfCard = lazy(() => import('./components/PdfCard').then((m) => ({ default: m.PdfCard })));

// Fixed-height placeholder while a below-fold section chunk loads, so
// the sections under it do not jump when it lands.
const HomeSectionFallback = ({ minHeight = 320 }: { minHeight?: number }) => (
  <div aria-hidden="true" style={{ minHeight }} />
);
const ArticleDetailView = lazy(() => import('./components/ArticleDetailView').then((m) => ({ default: m.ArticleDetailView })));
const ArticlesSection = lazy(() => import('./components/ArticlesSection').then((m) => ({ default: m.ArticlesSection })));
const SubjectHubPage = lazy(() => import('./components/SubjectHubPage').then((m) => ({ default: m.SubjectHubPage })));
const FaqSection = lazy(() => import('./components/FaqSection').then((m) => ({ default: m.FaqSection })));
const DailyQuiz = lazy(() => import('./components/DailyQuiz').then((m) => ({ default: m.DailyQuiz })));

// Shown while a lazily loaded tab view downloads its chunk.
const LazyViewFallback = () => (
  <div className="max-w-2xl mx-auto px-4 py-24 text-center font-bengali">
    <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
    <p className="text-base font-bold text-stone-900">লোড হচ্ছে…</p>
  </div>
);
import { updateSEOMetadata } from './utils/seo';
// Lazy Supabase (20 Dec 2026 perf guard): never static-import the
// 217 KB client here; load it only for admin-session checks, after
// first paint. scripts/check-perf-budget.mjs enforces this.
const loadSupabase = () => import('./utils/supabase').then((m) => m.supabase);
import { normalizeSearchText, searchTextMatches } from './utils/searchNormalize';

import { 
  Search, 
  Bookmark, 
  X
} from 'lucide-react';

export default function App() {
  // Primary state
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    // Deep link renders its own page first — no homepage flash and no
    // heavy homepage chunks competing on slow mobile (19-20 Dec perf).
    if (typeof window === 'undefined') return 'home';
    const seg = window.location.pathname.split('/')[1] || '';
    const direct: Record<string, ActiveTab> = {
      medha: 'medha', 'namaz-somoy': 'namaz-somoy', dua: 'dua',
      'islamic-names': 'islamic-names', 'hajj-umrah': 'hajj-umrah',
      'ajker-hadis': 'ajker-hadis', 'bisoy-ayat-hadis': 'bisoy-ayat-hadis',
      exam: 'exam', 'zakat-calculator': 'zakat-calculator',
      'ramadan-calendar-2027': 'ramadan-calendar-2027',
      'job-circulars': 'job-circulars', 'education-news': 'education-news',
      'pdf-library': 'pdf-library', articles: 'articles', diploma: 'diploma',
      'previous-questions': 'previous-questions', 'submit-article': 'submit-article',
      subject: 'subject', faq: 'faq',
    };
    return direct[seg] || 'home';
  });
  const [lang, setLang] = useState<'bn' | 'en'>('bn'); // Default to Bengali as primary audience is Bangladesh
  const [resources, setResources] = useState<PdfResource[]>(() => StorageService.getSyncResources());
  const [articles, setArticles] = useState<Article[]>(() => StorageService.getSyncArticles());
  // Settings never change at runtime any more: the eager Supabase
  // site_settings fetch was removed 9 Dec 2026 (empty table, GSC flagged
  // the request), and the Zakat calculator loads live app_settings itself.
  const [settings] = useState<SiteSettings>(() => StorageService.getSyncSettings());
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  // First paint is NOT blocked on the network: the bundled fallback
  // (content.json) is already in state, so the homepage renders at
  // once and the live load swaps in silently in the background.
  // isLoadingData is only set true by a deliberate, visible refresh
  // (e.g. the admin panel's refresh), never by the initial load.
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  // True when the live load timed out and the page is showing the bundled
  // fallback (content.json) instead of fresh Supabase data.
  const [isDataStale, setIsDataStale] = useState<boolean>(false);
  // True once the first loadAllData has settled — live data landed, or
  // the load gave up and the bundled fallback is final for this visit.
  // CLS guard (PageSpeed mobile, Dec 2026): the data-driven homepage
  // sections (Highlighted Articles, Job Circulars, Education News) show
  // fixed-height skeletons until this is true. Without it the fallback
  // (7 articles, 3 featured, no circulars/news) renders first and the
  // live swap ~1–15s later grows those sections, shifting everything
  // below them — the field CLS 0.42. The skeleton slots match the live
  // layout (6 highlighted cards, 3 circular/news cards), so the swap
  // replaces placeholders in place instead of moving the page.
  const [isLiveDataReady, setIsLiveDataReady] = useState<boolean>(false);
  // True while a single-article fetch for a deep link is in flight. The
  // loading screen stays up until it settles so a deep link is never
  // judged a 404 before Supabase has had its say. Initialised from the
  // URL so a deep link never flashes the homepage for one frame first.
  const [isResolvingDeepLink, setIsResolvingDeepLink] = useState<boolean>(() =>
    typeof window !== 'undefined' && /^\/(diploma|articles)\/[^/]+/.test(window.location.pathname)
  );
  // Deep-link slugs already attempted this page load (one try each — a
  // failed single fetch must still end in a 404, not a retry loop).
  const deepLinkSlugAttemptedRef = useRef<Set<string>>(new Set());

  // Reading Experience: Theme & Font Size
  const [theme, setThemeState] = useState<'light' | 'sepia' | 'dark'>(() => StorageService.getTheme());
  const [fontSize, setFontSizeState] = useState<'sm' | 'base' | 'lg' | 'xl'>(() => StorageService.getFontSize());

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('ALL');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedSession, setSelectedSession] = useState<string>('ALL');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Modals & Reader state
  const [selectedPdfForPreview, setSelectedPdfForPreview] = useState<PdfResource | null>(null);
  const [selectedArticleForRead, setSelectedArticleForRead] = useState<Article | null>(null);
  // Slug of the article whose full body is being fetched right now (an
  // in-app open from a light list row). While set, the article view
  // shows body skeleton lines instead of the summary-as-body, so the
  // footer does not jump when the body lands (PERF-2).
  const [bodyLoadingSlug, setBodyLoadingSlug] = useState<string | null>(null);
  // Subject hub state: the code of the open hub (/subject/101 ... /subject/206).
  const [subjectCode, setSubjectCode] = useState<string | null>(null);
  const [namazCity, setNamazCity] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/namaz-somoy\/([^/]+)/);
    return m && isPrayerDistrictId(m[1]) ? m[1] : null;
  });
  // Dua library state: the slug of the open dua (/dua/:slug), null for the hub.
  const [duaSlug, setDuaSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/dua\/([^/]+)/);
    return m ? m[1] : null;
  });
  // Bisoy ayat-hadith state: the slug of the open topic
  // (/bisoy-ayat-hadis/:slug), null for the hub.
  const [bisoySlug, setBisoySlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/bisoy-ayat-hadis\/([^/]+)/);
    return m ? m[1] : null;
  });
  // Islamic names state: the sub-path after /islamic-names ('', 'chele',
  // 'meye', 'chele/aa', ...), null when not on the names pages.
  const [namesSubpath, setNamesSubpath] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/islamic-names\/(.+)$/);
    return m ? m[1] : null;
  });
  // Hajj & Umrah guide state: the slug of the open step
  // (/hajj-umrah/:slug), null for the hub.
  const [hajjSlug, setHajjSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/hajj-umrah\/([^/]+)/);
    return m ? m[1] : null;
  });
  // Exam portal state: the slug of the open exam (/exam/:slug), null
  // for the hub.
  const [examSlug, setExamSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/exam\/([^/]+)/);
    return m ? m[1] : null;
  });
  // Medha series state: the slug of the open book (/medha/:slug), null for the hub.
  const [medhaSlug, setMedhaSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const m = window.location.pathname.match(/^\/medha\/([^/]+)/);
    return m ? m[1] : null;
  });
  // Where the article reader returns to on back: a subject hub path when the
  // article was opened from a hub, null otherwise (home / list fallback).
  const [articleReturnPath, setArticleReturnPath] = useState<string | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  // Total site visits from Supabase (null = analytics tables not set up yet).
  const [totalVisitors, setTotalVisitors] = useState<number | null>(null);
  const [isBlueprintOpen, setIsBlueprintOpen] = useState(false);
  const [isBookmarksDrawerOpen, setIsBookmarksDrawerOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [isPrayerModalOpen, setIsPrayerModalOpen] = useState(false);
  const [isContentEditorOpen, setIsContentEditorOpen] = useState(false);
  const [editingArticleForEditor, setEditingArticleForEditor] = useState<Article | null>(null);
  const [articleMenuFilter, setArticleMenuFilter] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('menu');
    }
    return null;
  });

  const librarySectionRef = useRef<HTMLDivElement>(null);

  // Monitor Supabase session for admin authentication state
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null;
    let cancelled = false;
    loadSupabase().then((supabase) => {
      if (cancelled) return;
      supabase.auth.getSession().then(({ data: { session } }) => {
        setIsAdminAuthenticated(Boolean(session));
      });
      subscription = supabase.auth.onAuthStateChange((_event, session) => {
        setIsAdminAuthenticated(Boolean(session));
      }).data.subscription;
    });
    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  const handleOpenAdmin = () => {
    setIsAdminOpen(true);
  };

  const handleSecretAdminTrigger = () => {
    handleOpenAdmin();
  };

  // Admin access triggers (Keyboard: Ctrl+Shift+A or Alt+A, or URL query: ?admin=1 / #admin)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) || (e.altKey && (e.key === 'a' || e.key === 'A'))) {
        e.preventDefault();
        handleOpenAdmin();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1' || params.get('admin') === 'true' || window.location.hash === '#admin') {
      handleOpenAdmin();
    }

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Sync initial theme
  useEffect(() => {
    StorageService.setTheme(theme);
  }, [theme]);

  // Load initial data in the background: the bundled fallback is
  // already on screen, so the visitor never waits on a spinner for
  // the live load (a Supabase cold start used to blank the page for
  // ~10s: a 5s window, one retry, then the fallback). The watchdog is
  // not armed for the background load — it only guards visible loads.
  useEffect(() => {
    const deepLink = getDeepLinkArticleSlug();
    if (deepLink) {
      // Deep-link fast path: fetch ONLY this article first. The full
      // lists/resources/settings load is deferred until the article has
      // landed, so five parallel Supabase queries do not compete with
      // the one query the visitor is waiting on (PERF-1). The article
      // skeleton is already on screen while it loads.
      resolveDeepLinkArticle(deepLink.slug, deepLink.section, () => {
        deferAfterFirstRender(() => {
          loadAllData({ background: true }).catch(() => {});
        });
      });
    } else if (/^\/(medha|namaz-somoy|dua|islamic-names|hajj-umrah|ajker-hadis|bisoy-ayat-hadis|exam|zakat-calculator|ramadan-calendar-2027)(\/|$)/.test(window.location.pathname)) {
      // Medha hub needs no articles/resources — defer the full load so
      // it does not compete with covers/chunk on slow mobile (19 Dec).
      const t = setTimeout(() => loadAllData({ background: true }).catch(() => {}), 3000);
      return () => { clearTimeout(t); clearLoadingWatchdog(); };
    } else {
      loadAllData({ background: true }).catch(() => {});
    }
    return () => clearLoadingWatchdog();
  }, []);

  // Record one site visit per browser session and load the total visitor count.
  // On an article deep link this waits until the article has rendered:
  // the visit insert + count must not compete with the single article
  // query for the network (PERF-1).
  useEffect(() => {
    if (isResolvingDeepLink) return;
    StorageService.recordSiteVisit().then(() => {
      StorageService.getSiteVisitCount().then((count) => setTotalVisitors(count));
    });
  }, [isResolvingDeepLink]);

  // Live data normally arrives in ~1s, but a Supabase cold start can take
  // several seconds. Past the timeout, stop waiting: keep the bundled
  // fallback already in state and say so, instead of leaving the visitor
  // on the loading screen (or judging a deep link against stale data).
  // The gate is ALSO guarded by an independent watchdog timer
  // (armLoadingWatchdog below) that force-opens it after the same
  // timeout no matter what — the race inside loadAllData is not the
  // only thing standing between the visitor and the page.
  const DATA_LOAD_TIMEOUT_MS = 5000;

  // Independent watchdog for the loading gate. Armed on mount and on
  // every visible load start; cleared when loading finishes normally.
  // It opens the gate even if loadAllData never runs, throws before its
  // race, or the browser throttles/freezes the data-load timers (which
  // happens on phones when the tab is backgrounded) — the spinner can
  // never stay up forever on any network, with or without Supabase.
  const loadingWatchdogRef = useRef<number | undefined>(undefined);

  const clearLoadingWatchdog = () => {
    if (typeof window !== 'undefined' && loadingWatchdogRef.current !== undefined) {
      window.clearTimeout(loadingWatchdogRef.current);
      loadingWatchdogRef.current = undefined;
    }
  };

  const armLoadingWatchdog = () => {
    if (typeof window === 'undefined') return;
    clearLoadingWatchdog();
    loadingWatchdogRef.current = window.setTimeout(() => {
      setIsLoadingData(false);
    }, DATA_LOAD_TIMEOUT_MS);
  };

  // Run a non-critical job after the first paint: requestIdleCallback
  // when available, else a 0ms timer (lets React commit first). Used to
  // defer the full lists/resources/settings load on article deep links
  // until the single article has landed (PERF-1).
  const deferAfterFirstRender = (fn: () => void) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(fn, { timeout: 2000 });
    } else {
      setTimeout(fn, 0);
    }
  };

  const loadAllData = async (opts?: { silent?: boolean; background?: boolean }) => {
    // showGate: only a deliberate visible refresh blanks the page with
    // the loading screen. The initial load runs as `background` (the
    // bundled fallback is already on screen), and `silent` refreshes
    // (e.g. after a download click) never show it either.
    // allowRetry / markStale: a background load still gets one retry
    // after a cold-start timeout and still raises the stale banner when
    // live data cannot be reached at all — it just never blanks the
    // page while doing so. A silent refresh does neither.
    const showGate = !opts?.silent && !opts?.background;
    const allowRetry = !opts?.silent || Boolean(opts?.background);
    const markStale = !opts?.silent || Boolean(opts?.background);
    if (showGate) {
      setIsLoadingData(true);
      setIsDataStale(false);
      armLoadingWatchdog();
    }
    // One attempt: the full load racing the timeout. The article list
    // is the LIGHT query (metadata only, no body text — see
    // getArticlesLight); a single article's full body is fetched on
    // demand when it is opened.
    const loadOnce = () => {
      // FIX (9 Dec 2026 — owner's GSC screenshot): getSiteSettings() is NOT
      // fetched here any more. The site_settings table is empty (0 rows, so
      // the call could only ever return the bundled fallback — which is
      // already the settings state's initial value, line 84) and Googlebot's
      // page test flagged this one request as "couldn't be loaded". The live
      // Zakat settings (nisab, gold/silver rates) live in app_settings and
      // are loaded on demand by the Zakat calculator via getAppSettings(),
      // so dropping this eager call changes nothing visible and removes one
      // request from every page load.
      const loadPromise = Promise.all([
        StorageService.getPdfResources(),
        StorageService.getArticlesLight()
      ]);
      const timeoutPromise = new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), DATA_LOAD_TIMEOUT_MS);
      });
      return Promise.race([loadPromise, timeoutPromise]);
    };
    try {
      let result = await loadOnce();
      if (!result && allowRetry) {
        // First window expired — most likely a Supabase cold start that
        // the first attempt has now woken up. Give it one more window
        // (watchdog re-armed for a visible load, so the gate stays
        // closed for the retry) before falling back to the bundled
        // content.
        console.warn('[Data Load] Live data timed out after 5s; retrying once before showing fallback content.');
        if (showGate) armLoadingWatchdog();
        result = await loadOnce();
      }
      if (result) {
        const [fetchedResources, fetchedArticles] = result;
        setResources(fetchedResources);
        setArticles(fetchedArticles);
        if (markStale) setIsDataStale(false);
        // If a deep-link single-article fetch is still in flight but the
        // full load already brought that article, stop waiting for it.
        const deepLink = getDeepLinkArticleSlug();
        if (deepLink && fetchedArticles.some((a) => a.slug === deepLink.slug || a.id === deepLink.slug)) {
          setIsResolvingDeepLink(false);
        }
      } else {
        if (markStale) setIsDataStale(true);
        console.warn('[Data Load] Live data timed out after retry; showing bundled fallback content.');
      }
    } catch (err) {
      console.warn('Error loading data in loadAllData:', err);
      if (markStale) setIsDataStale(true);
    } finally {
      if (showGate) {
        clearLoadingWatchdog();
        setIsLoadingData(false);
      }
    }
    setBookmarks(StorageService.getBookmarks());
    setCompletedIds(StorageService.getCompletedResources());
    // The data in state is now final for this visit (live, or fallback
    // after the retry gave up) — the homepage skeletons can give way to
    // the real sections. Set on every loadAllData completion; later
    // manual refreshes re-set the same true value.
    setIsLiveDataReady(true);
  };

  // The article slug from a /diploma/:slug or /articles/:slug deep link,
  // or null when the current URL is not an article deep link.
  const getDeepLinkArticleSlug = (): { slug: string; section: 'diploma' | 'articles' } | null => {
    if (typeof window === 'undefined') return null;
    const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');
    const segments = pathname.split('/');
    if (segments.length >= 2 && (segments[0] === 'diploma' || segments[0] === 'articles')) {
      return { slug: segments[1], section: segments[0] as 'diploma' | 'articles' };
    }
    return null;
  };

  // Fetch ONE article by slug for a deep link. Returns true when a fetch
  // was started (callers must defer the 404 verdict until it settles)
  // and false when this slug was already attempted (callers may 404).
  // On success the article is merged into the list and shown at once,
  // and the loading gate opens early — the visitor does not wait for the
  // full table when the one article they asked for is already here.
  // onSettled runs once the fetch (or its timeout) has settled, so the
  // caller can start the deferred full load after the article (PERF-1).
  const resolveDeepLinkArticle = (slug: string, section: 'diploma' | 'articles', onSettled?: () => void): boolean => {
    if (deepLinkSlugAttemptedRef.current.has(slug)) return false;
    deepLinkSlugAttemptedRef.current.add(slug);
    setIsResolvingDeepLink(true);
    const fetchPromise = StorageService.getArticleBySlug(slug);
    const timeoutPromise = new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), DATA_LOAD_TIMEOUT_MS);
    });
    Promise.race([fetchPromise, timeoutPromise])
      .then((article) => {
        if (article) {
          setArticles((prev) => {
            if (prev.some((a) => a.slug === article.slug || a.id === article.id)) return prev;
            return [article, ...prev];
          });
          setSelectedArticleForRead(article);
          setActiveTab(section === 'articles' ? 'articles' : 'diploma');
          clearLoadingWatchdog();
          setIsLoadingData(false);
        }
      })
      .catch((err) => {
        console.warn('[Deep Link] Failed to fetch article by slug:', slug, err?.message);
      })
      .finally(() => {
        setIsResolvingDeepLink(false);
        onSettled?.();
      });
    return true;
  };

  const handleThemeChange = (newTheme: 'light' | 'sepia' | 'dark') => {
    setThemeState(newTheme);
    StorageService.setTheme(newTheme);
  };

  const handleFontSizeChange = (newSize: 'sm' | 'base' | 'lg' | 'xl') => {
    setFontSizeState(newSize);
    StorageService.setFontSize(newSize);
  };

  const handleDownloadIncrement = (id: string) => {
    StorageService.incrementDownload(id);
    // Silent refresh: a download click must not flash the loading screen.
    loadAllData({ silent: true });
  };

  const handleToggleBookmark = (id: string) => {
    StorageService.toggleBookmark(id);
    setBookmarks(StorageService.getBookmarks());
  };

  const handleToggleComplete = (id: string) => {
    StorageService.toggleCompletedResource(id);
    setCompletedIds(StorageService.getCompletedResources());
  };

  const handlePreviewResource = (res: PdfResource) => {
    setSelectedPdfForPreview(res);
    StorageService.setLastReadResource(res.id, res.title, res.titleBn);
  };

  // Active filter count calculation (the hero search query counts too:
  // the library silently inherits it, so it must show in the count).
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedCourse !== 'ALL') count++;
    if (selectedSubject !== 'ALL') count++;
    if (selectedYear !== 'ALL') count++;
    if (selectedSession !== 'ALL') count++;
    if (selectedLanguage !== 'ALL') count++;
    if (selectedCategory !== 'ALL') count++;
    if (searchQuery.trim()) count++;
    return count;
  }, [selectedCourse, selectedSubject, selectedYear, selectedSession, selectedLanguage, selectedCategory, searchQuery]);

  const handleResetFilters = () => {
    setSelectedCourse('ALL');
    setSelectedSubject('ALL');
    setSelectedYear('ALL');
    setSelectedSession('ALL');
    setSelectedLanguage('ALL');
    setSelectedCategory('ALL');
    setSearchQuery('');
  };

  // Fetch the full body for a list (light) article in the background
  // and swap it in when it lands. List rows carry no contentMarkdown,
  // so opening one must fetch the body on demand — otherwise the
  // reader would see only the summary. The article view opens at once
  // (title, cover, summary) and the body fills in when it arrives.
  const ensureFullArticleContent = (art: Article) => {
    if (art.contentMarkdownBn || art.contentMarkdownEn) return;
    setBodyLoadingSlug(art.slug);
    StorageService.getArticleBySlug(art.slug)
      .then((full) => {
        if (!full) return;
        setArticles((prev) => prev.map((a) => (a.slug === full.slug || a.id === full.id ? full : a)));
        setSelectedArticleForRead((prev) => (prev && (prev.slug === full.slug || prev.id === full.id) ? full : prev));
      })
      .catch(() => {})
      .finally(() => {
        setBodyLoadingSlug((prev) => (prev === art.slug ? null : prev));
      });
  };

  // URL routing synchronization (HTML5 History API)
  const syncRouteFromLocation = (articlesList: Article[] = articles, resourcesList: PdfResource[] = resources) => {
    if (typeof window === 'undefined') return;
    const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');
    const searchParams = new URLSearchParams(window.location.search);
    setArticleMenuFilter(searchParams.get('menu'));

    if (!pathname || pathname === 'home') {
      setActiveTab('home');
      setSelectedArticleForRead(null);
      updateSEOMetadata({
        title: 'ইসলামী ব্যাংকিং ডিপ্লোমা | Islami Banking Diploma (DIB)',
        canonicalPath: '/'
      });
      return;
    }

    const segments = pathname.split('/');
    // Subject hub pages: /subject/101 ... /subject/206 (additive routes).
    // The hub component owns the FAQPage JSON-LD, so only title/canonical
    // are set here. /subject with no (or an invalid) code is not a page.
    if (segments[0] === 'subject') {
      const code = segments[1];
      if (code && isSubjectCode(code)) {
        setSubjectCode(code);
        setSelectedArticleForRead(null);
        setActiveTab('subject');
        const subj = getSubjectByCode(code);
        updateSEOMetadata({
          title: `কোড ${code} — ${subj?.nameBn} | ইসলামী ব্যাংকিং ডিপ্লোমা`,
          description: `DIB Part ${subj?.part} কোড ${code} (${subj?.nameEn}) — বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর ও সম্পূর্ণ গাইড।`,
          canonicalPath: `/subject/${code}`
        });
        return;
      }
      setSubjectCode(null);
      setActiveTab('home');
      setSelectedArticleForRead(null);
      updateSEOMetadata({
        title: 'ইসলামী ব্যাংকিং ডিপ্লোমা | Islami Banking Diploma (DIB)',
        canonicalPath: '/'
      });
      return;
    }
    // Prayer-times pages: /namaz-somoy, /namaz-somoy/:city, /ramadan-calendar-2027.
    // Explicit branches (not the generic validTabs fallback) so they get
    // proper Bengali titles instead of the UPPERCASE slug fallback.
    // An unknown city slug falls back to Dhaka rather than a 404 — the
    // page still works; the prerender (api/og.js) 404s it instead.
    if (segments[0] === 'namaz-somoy') {
      const city = segments[1] || null;
      setNamazCity(city && isPrayerDistrictId(city) ? city : null);
      setSelectedArticleForRead(null);
      setActiveTab('namaz-somoy');
      const d = getDistrict(city && isPrayerDistrictId(city) ? city : null);
      updateSEOMetadata({
        title: city && isPrayerDistrictId(city)
          ? `${d.nameBn} জেলার নামাজের সময়, সেহরি ও ইফতারের সময়`
          : `আজকের নামাজের সময় ${d.nameBn} | সেহরি ও ইফতারের সময়`,
        description: `আজকের ফজর, যোহর, আসর, মাগরিব ও এশার ওয়াক্ত, সেহরির শেষ সময় ও ইফতারের সময় — ${d.nameBn} ও বাংলাদেশের সব জেলার জন্য। হানাফী মাযহাব, ফজর ১৮°।`,
        canonicalPath: city && isPrayerDistrictId(city) ? `/namaz-somoy/${city}` : '/namaz-somoy'
      });
      return;
    }
    if (pathname === 'ramadan-calendar-2027') {
      setNamazCity(null);
      setSelectedArticleForRead(null);
      setActiveTab('ramadan-calendar-2027');
      updateSEOMetadata({
        title: 'রমজান ক্যালেন্ডার ২০২৭ | সেহরি ও ইফতারের সময়সূচি',
        description: 'রমজান ২০২৭ (১৪৪৮ হিজরি) — ৩০ দিনের সেহরি ও ইফতারের সময়সূচি। ১ রমজান সম্ভাব্য ৯ ফেব্রুয়ারি ২০২৭। চাঁদ দেখা সাপেক্ষে তারিখ বদলাতে পারে।',
        canonicalPath: '/ramadan-calendar-2027'
      });
      return;
    }
    // Dua library: /dua (hub) and /dua/:slug. An unknown slug is a real
    // 404 — never fall back to the hub (the prerender 404s it too).
    if (segments[0] === 'dua') {
      const slug = segments[1] || null;
      setSelectedArticleForRead(null);
      if (slug && !isDuaSlug(slug)) {
        setDuaSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
        return;
      }
      setDuaSlug(slug);
      setActiveTab('dua');
      if (slug) {
        const dua = getDuaIndexBySlug(slug);
        updateSEOMetadata({
          title: `${dua?.titleBn} | দোয়ার ভান্ডার`,
          description: `${dua?.titleBn} — ${dua?.meaning} উৎস: ${dua?.sourceCollection} ${dua?.sourceNumber} (${dua?.sourceGrading})।`,
          canonicalPath: `/dua/${slug}`
        });
      } else {
        updateSEOMetadata({
          title: 'দোয়ার ভান্ডার | প্রতিদিনের দোয়া, আরবি, উচ্চারণ ও অর্থসহ',
          description: 'প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের ২২৯টি যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।',
          canonicalPath: '/dua'
        });
      }
      return;
    }
    // Islamic names: /islamic-names (hub), /islamic-names/chele|meye
    // (gender pages) and /islamic-names/chele|meye/:letter (letter
    // pages). An invalid sub-path is a real 404 — never fall back to
    // the hub (the prerender 404s it too).
    if (segments[0] === 'islamic-names') {
      const subpath = segments.slice(1).join('/');
      setSelectedArticleForRead(null);
      const route = resolveNamesRoute(subpath);
      if (!route) {
        setNamesSubpath(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
        return;
      }
      setNamesSubpath(subpath);
      setActiveTab('islamic-names');
      updateSEOMetadata({
        title: namesRouteTitle(route),
        description: namesRouteDescription(route),
        canonicalPath: namesRouteCanonicalPath(route)
      });
      return;
    }
    // Hajj & Umrah guide: /hajj-umrah (hub) and /hajj-umrah/:slug
    // (step pages). An unknown slug is a real 404 — never fall back to
    // the hub (the prerender 404s it too).
    if (segments[0] === 'hajj-umrah') {
      const slug = segments[1] || null;
      setSelectedArticleForRead(null);
      if (slug && !isHajjStepSlug(slug)) {
        setHajjSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
        return;
      }
      setHajjSlug(slug);
      setActiveTab('hajj-umrah');
      if (slug) {
        const step = getHajjStepMetaBySlug(slug);
        updateSEOMetadata({
          title: step ? hajjStepTitle(step) : HAJJ_HUB_TITLE,
          description: step ? hajjStepDescription(step) : HAJJ_HUB_DESCRIPTION,
          canonicalPath: step ? hajjStepCanonicalPath(step) : '/hajj-umrah'
        });
      } else {
        updateSEOMetadata({
          title: HAJJ_HUB_TITLE,
          description: HAJJ_HUB_DESCRIPTION,
          canonicalPath: '/hajj-umrah'
        });
      }
      return;
    }
    // Daily hadith: /ajker-hadis (one page; the content is date-driven).
    if (segments[0] === 'ajker-hadis') {
      setSelectedArticleForRead(null);
      setActiveTab('ajker-hadis');
      updateSEOMetadata({
        title: 'আজকের হাদীস | প্রতিদিন ৪টি যাচাই করা হাদীস',
        description: 'প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।',
        canonicalPath: '/ajker-hadis'
      });
      return;
    }
    // Bisoy ayat-hadith: /bisoy-ayat-hadis (hub) and
    // /bisoy-ayat-hadis/:slug. An unknown slug is a real 404 — never
    // fall back to the hub (the prerender 404s it too).
    if (segments[0] === 'bisoy-ayat-hadis') {
      const slug = segments[1] || null;
      setSelectedArticleForRead(null);
      if (slug && !isBisoyTopicSlug(slug)) {
        setBisoySlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
        return;
      }
      setBisoySlug(slug);
      setActiveTab('bisoy-ayat-hadis');
      if (slug) {
        const topic = getBisoyTopicIndexBySlug(slug);
        updateSEOMetadata({
          title: `${topic?.searchTitle} | বিষয়ভিত্তিক আয়াত ও হাদীস`,
          description: `${topic?.searchTitle} — ${topic?.ayatCount}টি আয়াত ও ${topic?.hadithCount}টি হাদীস, আরবি, অনুবাদ ও যাচাই করা উৎসসহ।`,
          canonicalPath: `/bisoy-ayat-hadis/${slug}`
        });
      } else {
        updateSEOMetadata({
          title: 'বিষয়ভিত্তিক আয়াত ও হাদীস | ৫৩২টি বিষয়ে কুরআন ও হাদীস',
          description: 'বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২টি বিষয়ের সংকলন। ঈমান, তাওহিদ, সালাত, যাকাত, সাওম, হজসহ ১৩টি বিষয় প্রকাশিত — আরবি, অনুবাদ ও যাচাই করা উৎসসহ।',
          canonicalPath: '/bisoy-ayat-hadis'
        });
      }
      return;
    }
    // MCQ exam portal: /exam (hub) and /exam/:slug. An unknown slug is
    // a real 404 — never fall back to the hub (the prerender 404s it too).
    if (segments[0] === 'exam') {
      const slug = segments[1] || null;
      setSelectedArticleForRead(null);
      if (slug && !isExamSlug(slug)) {
        setExamSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
        return;
      }
      setExamSlug(slug);
      setActiveTab('exam');
      if (slug) {
        const exam = getExamMetaBySlug(slug);
        updateSEOMetadata({
          title: `${exam?.titleBn} | পরীক্ষা কেন্দ্র`,
          description: `${exam?.descriptionBn} ${toBengaliNumerals(exam?.questionsCount ?? 0)}টি প্রশ্ন · ${toBengaliNumerals(exam?.durationMinutes ?? 0)} মিনিট · পাস ${toBengaliNumerals(exam?.passPercent ?? 0)}%।`,
          canonicalPath: `/exam/${slug}`
        });
      } else {
        updateSEOMetadata({
          title: 'পরীক্ষা কেন্দ্র | MCQ মক টেস্ট, টাইমার ও মেধাতালিকা',
          description: 'যাচাই করা প্রশ্নে MCQ মক টেস্ট — সময় ধরে পরীক্ষা দিন, স্কোর ও সঠিক উত্তর দেখুন, মেধাতালিকায় নিজের জায়গা খুঁজুন। অ্যাকাউন্ট লাগে না।',
          canonicalPath: '/exam'
        });
      }
      return;
    }
    // Medha series: /medha (hub) and /medha/:slug. Unknown slug = 404.
    if (segments[0] === 'medha') {
      const slug = segments[1] || null;
      setSelectedArticleForRead(null);
      if (slug && !isMedhaSlug(slug)) {
        setMedhaSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
        return;
      }
      setMedhaSlug(slug);
      setActiveTab('medha');
      if (slug) {
        const book = getMedhaBookMetaBySlug(slug);
        updateSEOMetadata({
          title: `${book?.titleBn} — ফ্রি PDF ডাউনলোড | মেধা সিরিজ`,
          description: `${book?.descriptionBn} ${toBengaliNumerals(book?.pages ?? 0)} পৃষ্ঠা, ${toBengaliNumerals((book?.questions ?? 0).toLocaleString('en-US'))}টি প্রশ্ন। সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।`,
          canonicalPath: `/medha/${slug}`
        });
      } else {
        updateSEOMetadata({
          title: 'মেধা সিরিজ — বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ফ্রি বই',
          description: 'বিষয়ভিত্তিক প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যার মেধা সিরিজের বই — বাংলা, ইংরেজি, গণিত, সাধারণ জ্ঞান, বিজ্ঞান। সব বই সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।',
          canonicalPath: '/medha'
        });
      }
      return;
    }
    if (segments.length >= 2) {
      const [section, slug] = segments;
      if (section === 'diploma' || section === 'articles') {
        const matched = articlesList.find(a => a.slug === slug || a.id === slug);
        if (matched) {
          setSelectedArticleForRead(matched);
          ensureFullArticleContent(matched);
          setActiveTab(section === 'articles' ? 'articles' : 'diploma');
          return;
        }
        const matchedRes = resourcesList.find(r => r.slug === slug || r.id === slug);
        if (matchedRes) {
          setSelectedPdfForPreview(matchedRes);
          setActiveTab('diploma');
          return;
        }
        // No match in the loaded lists. The article may exist only in
        // Supabase (published after the last deploy) and the full load
        // may have timed out on a cold start — fetch just this slug
        // before calling it a 404. resolveDeepLinkArticle returns true
        // while that fetch is in flight (the verdict waits for it) and
        // false once it has been attempted (fall through to 404 below).
        if (resolveDeepLinkArticle(slug, section as 'diploma' | 'articles')) {
          return;
        }
      } else if (section === 'questions') {
        const matchedRes = resourcesList.find(r => r.slug === slug || r.id === slug);
        if (matchedRes) {
          setSelectedPdfForPreview(matchedRes);
          setActiveTab('previous-questions');
          return;
        }
      }
    }

    if (pathname === 'zakat-calculator') {
      setActiveTab('zakat-calculator');
      setSelectedArticleForRead(null);
      updateSEOMetadata({
        title: 'যাকাত ক্যালকুলেটর (Zakat Calculator) | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'আপনার সম্পদের পরিমাণ লিখে নিসাব অনুযায়ী যাকাতের আনুমানিক হিসাব জানুন। নিসাবের টাকার মূল্য আপনার দেওয়া দামের ভিত্তিতে হিসাব হয়।',
        canonicalPath: '/zakat-calculator'
      });
      return;
    }

    if (pathname === 'quiz') {
      setActiveTab('quiz');
      setSelectedArticleForRead(null);
      updateSEOMetadata({
        title: 'আজকের কুইজ | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'প্রতিদিন ৩টি সহজ প্রশ্ন — ইসলাম, যাকাত ও ইসলামী ব্যাংকিং নিয়ে। সঠিক হলে অভিনন্দন, ভুল হলে সঠিক উত্তরটাই শিখে নিন।',
        canonicalPath: '/quiz'
      });
      return;
    }

    if (pathname === 'job-circulars') {
      setActiveTab('job-circulars');
      setSelectedArticleForRead(null);
      updateSEOMetadata({
        title: 'নিয়োগ বিজ্ঞপ্তি | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'সরকারি চাকরি ও শিক্ষা খাতের চলমান নিয়োগ বিজ্ঞপ্তি — পদ, পদসংখ্যা, আবেদনের শেষ তারিখ ও অফিসিয়াল আবেদনের লিংকসহ এক নজরে।',
        canonicalPath: '/job-circulars'
      });
      return;
    }

    if (pathname === 'education-news') {
      setActiveTab('education-news');
      setSelectedArticleForRead(null);
      updateSEOMetadata({
        title: 'শিক্ষা সংবাদ | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'এনটিআরসিএ শিক্ষক নিবন্ধন ও নিয়োগ, পরীক্ষার তারিখ, ফলাফল, বিজ্ঞপ্তি এবং শিক্ষা বিষয়ক যাচাই করা খবর — সহজ বাংলায়, উৎসসহ।',
        canonicalPath: '/education-news'
      });
      return;
    }

    if (pathname === 'admin' || pathname === 'login') {
      setSelectedArticleForRead(null);
      // Protected route: check Supabase session
      loadSupabase().then((supabase) => supabase.auth.getSession()).then(({ data: { session } }) => {
        const isAuth = Boolean(session);
        setIsAdminAuthenticated(isAuth);
        if (pathname === 'admin') {
          if (!isAuth) {
            // Redirect unauthenticated user to /login
            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', '/login');
            }
            setActiveTab('login');
            setIsAdminOpen(true);
            updateSEOMetadata({
              title: 'অ্যাডমিন লগইন | ইসলামী ব্যাংকিং ডিপ্লোমা',
              canonicalPath: '/login'
            });
          } else {
            setActiveTab('admin');
            setIsAdminOpen(true);
            updateSEOMetadata({
              title: 'অ্যাডমিনিস্ট্রেটর পোর্টাল | ইসলামী ব্যাংকিং ডিপ্লোমা',
              canonicalPath: '/admin'
            });
          }
        } else {
          // /login route
          setActiveTab('login');
          setIsAdminOpen(true);
          updateSEOMetadata({
            title: 'অ্যাডমিন লগইন | ইসলামী ব্যাংকিং ডিপ্লোমা',
            canonicalPath: '/login'
          });
        }
      });
      return;
    }

    const validTabs: ActiveTab[] = [
      'home', 'banking', 'diploma', 'previous-questions', 'islamic-studies',
      'quran-hadith', 'fiqh-fatwa', 'pdf-library', 'articles', 'mock-test', 'quiz',
      'faq', 'job-circulars', 'education-news', 'bookmarks-view', 'about', 'contact', 'submit-article', 'privacy', 'disclaimer',
      'zakat-calculator', 'namaz-somoy', 'ramadan-calendar-2027', 'dua', 'islamic-names', 'hajj-umrah', 'ajker-hadis', 'bisoy-ayat-hadis', 'exam', 'medha', 'admin', 'login'
    ];
    if (validTabs.includes(pathname as ActiveTab)) {
      setActiveTab(pathname as ActiveTab);
      setSelectedArticleForRead(null);
      // Proper Bengali titles for informational pages (the generic
      // fallback would render the raw slug, e.g. "SUBMIT-ARTICLE").
      const infoPageTitles: Record<string, string> = {
        'submit-article': 'লেখা পাঠান | ইসলামী ব্যাংকিং ডিপ্লোমা',
      };
      updateSEOMetadata({
        title: infoPageTitles[pathname] || `${pathname.toUpperCase()} | ইসলামী ব্যাংকিং ডিপ্লোমা`,
        canonicalPath: `/${pathname}`
      });
    } else {
      setActiveTab('not-found');
      setSelectedArticleForRead(null);
      // The in-app 404 must not self-canonicalize or look indexable to
      // JS-rendering crawlers: noindex + canonical back to the homepage.
      updateSEOMetadata({
        title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
        canonicalPath: '/',
        robots: 'noindex, follow'
      });
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      syncRouteFromLocation();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [articles, resources]);

  // Resolve the URL only after the first live data load finishes. On a
  // fresh load the article/resource lists initially contain only the stale
  // bundled fallback (content.json), so syncing immediately would show the
  // in-app 404 page for any article/PDF published after the last deploy —
  // even though the live Supabase data (which arrives moments later)
  // contains it. Deferring the verdict until loading finishes means a
  // deep link is judged against live data, not the old bundle. Also wait
  // out a deep-link single-article fetch (isResolvingDeepLink): the 404
  // verdict must wait for that fetch to settle, not race it.
  useEffect(() => {
    if (isLoadingData || isResolvingDeepLink) return;
    if (articles.length > 0 || resources.length > 0) {
      syncRouteFromLocation(articles, resources);
    }
  }, [articles, resources, isLoadingData, isResolvingDeepLink]);

  const handleOpenArticle = (art: Article, returnPath?: string) => {
    setSelectedArticleForRead(art);
    ensureFullArticleContent(art);
    // Remember where the reader came from (a subject hub path) so the back
    // button returns there. Undefined = keep the current return path (the
    // "পরের লেখা" card chains within the same hub).
    if (returnPath !== undefined) setArticleReturnPath(returnPath);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `/diploma/${art.slug}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseArticle = () => {
    setSelectedArticleForRead(null);
    // Back to where the article was opened from (a subject hub), else the
    // previous tab's list. The return path is one-shot: clear it so the
    // next article opened from a list does not inherit it.
    const returnPath = articleReturnPath;
    setArticleReturnPath(null);
    if (typeof window !== 'undefined') {
      const fallbackPath = returnPath || (activeTab === 'articles' ? '/articles' : (activeTab === 'home' ? '/' : (activeTab === 'subject' && subjectCode ? `/subject/${subjectCode}` : `/${activeTab}`)));
      window.history.pushState(null, '', fallbackPath);
    }
    updateSEOMetadata({
      title: 'ইসলামী ব্যাংকিং ডিপ্লোমা | Islami Banking Diploma (DIB)',
      canonicalPath: returnPath || (activeTab === 'articles' ? '/articles' : (activeTab === 'home' ? '/' : (activeTab === 'subject' && subjectCode ? `/subject/${subjectCode}` : `/${activeTab}`)))
    });
  };

  // Handle Tab changes that map to courses
  const handleSelectTabWithFilter = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSelectedArticleForRead(null);
    setArticleReturnPath(null);
    setArticleMenuFilter(null);
    if (typeof window !== 'undefined') {
      const targetPath = tab === 'home' ? '/' : `/${tab}`;
      window.history.pushState(null, '', targetPath);
    }
    if (tab === 'namaz-somoy') {
      setNamazCity(null);
      updateSEOMetadata({
        title: 'আজকের নামাজের সময় | সেহরি ও ইফতারের সময়',
        description: 'আজকের ফজর, যোহর, আসর, মাগরিব ও এশার ওয়াক্ত, সেহরির শেষ সময় ও ইফতারের সময় — ঢাকা ও বাংলাদেশের সব জেলার জন্য। হানাফী মাযহাব, ফজর ১৮°।',
        canonicalPath: '/namaz-somoy'
      });
    } else if (tab === 'ramadan-calendar-2027') {
      setNamazCity(null);
      updateSEOMetadata({
        title: 'রমজান ক্যালেন্ডার ২০২৭ | সেহরি ও ইফতারের সময়সূচি',
        description: 'রমজান ২০২৭ (১৪৪৮ হিজরি) — ৩০ দিনের সেহরি ও ইফতারের সময়সূচি। ১ রমজান সম্ভাব্য ৯ ফেব্রুয়ারি ২০২৭। চাঁদ দেখা সাপেক্ষে তারিখ বদলাতে পারে।',
        canonicalPath: '/ramadan-calendar-2027'
      });
    } else if (tab === 'dua') {
      setDuaSlug(null);
      updateSEOMetadata({
        title: 'দোয়ার ভান্ডার | প্রতিদিনের দোয়া, আরবি, উচ্চারণ ও অর্থসহ',
        description: 'প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের ২২৯টি যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।',
        canonicalPath: '/dua'
      });
    } else if (tab === 'islamic-names') {
      setNamesSubpath('');
      updateSEOMetadata({
        title: 'ইসলামিক নাম | ছেলে ও মেয়েদের অর্থসহ ইসলামিক নামের তালিকা',
        description: 'ছেলে ও মেয়েদের ২৪০টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ। অক্ষর ধরে বা খুঁজে পছন্দের নাম বের করুন।',
        canonicalPath: '/islamic-names'
      });
    } else if (tab === 'hajj-umrah') {
      setHajjSlug(null);
      updateSEOMetadata({
        title: HAJJ_HUB_TITLE,
        description: HAJJ_HUB_DESCRIPTION,
        canonicalPath: '/hajj-umrah'
      });
    } else if (tab === 'ajker-hadis') {
      updateSEOMetadata({
        title: 'আজকের হাদীস | প্রতিদিন ৪টি যাচাই করা হাদীস',
        description: 'প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।',
        canonicalPath: '/ajker-hadis'
      });
    } else if (tab === 'bisoy-ayat-hadis') {
      setBisoySlug(null);
      updateSEOMetadata({
        title: 'বিষয়ভিত্তিক আয়াত ও হাদীস | ৫৩২টি বিষয়ে কুরআন ও হাদীস',
        description: 'বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২টি বিষয়ের সংকলন। ঈমান, তাওহিদ, সালাত, যাকাত, সাওম, হজসহ ১৩টি বিষয় প্রকাশিত — আরবি, অনুবাদ ও যাচাই করা উৎসসহ।',
        canonicalPath: '/bisoy-ayat-hadis'
      });
    } else if (tab === 'medha') {
      setMedhaSlug(null);
      updateSEOMetadata({
        title: 'মেধা সিরিজ — বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ফ্রি বই',
        description: 'বিষয়ভিত্তিক প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যার মেধা সিরিজের বই — সব বই সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।',
        canonicalPath: '/medha'
      });
    } else if (tab === 'exam') {
      setExamSlug(null);
      updateSEOMetadata({
        title: 'পরীক্ষা কেন্দ্র | MCQ মক টেস্ট, টাইমার ও মেধাতালিকা',
        description: 'যাচাই করা প্রশ্নে MCQ মক টেস্ট — সময় ধরে পরীক্ষা দিন, স্কোর ও সঠিক উত্তর দেখুন, মেধাতালিকায় নিজের জায়গা খুঁজুন। অ্যাকাউন্ট লাগে না।',
        canonicalPath: '/exam'
      });
    } else if (tab === 'zakat-calculator') {
      updateSEOMetadata({
        title: 'যাকাত ক্যালকুলেটর (Zakat Calculator) | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'আপনার সম্পদের পরিমাণ লিখে নিসাব অনুযায়ী যাকাতের আনুমানিক হিসাব জানুন। নিসাবের টাকার মূল্য আপনার দেওয়া দামের ভিত্তিতে হিসাব হয়।',
        canonicalPath: '/zakat-calculator'
      });
    } else if (tab === 'quiz') {
      updateSEOMetadata({
        title: 'আজকের কুইজ | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'প্রতিদিন ৩টি সহজ প্রশ্ন — ইসলাম, যাকাত ও ইসলামী ব্যাংকিং নিয়ে। সঠিক হলে অভিনন্দন, ভুল হলে সঠিক উত্তরটাই শিখে নিন।',
        canonicalPath: '/quiz'
      });
    } else if (tab === 'job-circulars') {
      updateSEOMetadata({
        title: 'নিয়োগ বিজ্ঞপ্তি | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'সরকারি চাকরি ও শিক্ষা খাতের চলমান নিয়োগ বিজ্ঞপ্তি — পদ, পদসংখ্যা, আবেদনের শেষ তারিখ ও অফিসিয়াল আবেদনের লিংকসহ এক নজরে।',
        canonicalPath: '/job-circulars'
      });
    } else if (tab === 'education-news') {
      updateSEOMetadata({
        title: 'শিক্ষা সংবাদ | ইসলামী ব্যাংকিং ডিপ্লোমা',
        description: 'এনটিআরসিএ শিক্ষক নিবন্ধন ও নিয়োগ, পরীক্ষার তারিখ, ফলাফল, বিজ্ঞপ্তি এবং শিক্ষা বিষয়ক যাচাই করা খবর — সহজ বাংলায়, উৎসসহ।',
        canonicalPath: '/education-news'
      });
    } else {
      updateSEOMetadata({
        title: `${tab.toUpperCase()} | ইসলামী ব্যাংকিং ডিপ্লোমা`,
        canonicalPath: tab === 'home' ? '/' : `/${tab}`
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Auto preset filters according to top nav tabs
    if (tab === 'banking') {
      setSelectedCourse('Islamic-Banking');
      setSelectedSubject('ALL');
    } else if (tab === 'diploma') {
      setSelectedCourse('DIB-General');
      setSelectedSubject('ALL');
    } else if (tab === 'previous-questions') {
      setSelectedCategory('Question-Paper');
    } else if (tab === 'islamic-studies') {
      setSelectedCourse('Islamic-Studies');
      setSelectedSubject('ALL');
    } else if (tab === 'quran-hadith') {
      setSelectedCourse('Quran-Hadith');
      setSelectedSubject('ALL');
    } else if (tab === 'fiqh-fatwa') {
      setSelectedCourse('Fiqh-Fatwa');
      setSelectedSubject('ALL');
    } else if (tab === 'home' || tab === 'pdf-library') {
      // Keep existing
    }
  };

  // Dedicated URL path navigator supporting query params (e.g., /articles?menu=dib-part-1)
  const handleNavigateUrl = (path: string) => {
    setSelectedArticleForRead(null);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', path);
    }
    const [pathPart, searchPart] = path.split('?');
    const cleanPath = pathPart.replace(/^\/+|\/+$/g, '');
    const searchParams = new URLSearchParams(searchPart || '');
    const menuVal = searchParams.get('menu');
    setArticleMenuFilter(menuVal);

    if (cleanPath === 'articles') {
      setActiveTab('articles');
      updateSEOMetadata({
        title: 'আর্টিকেল ও কলাম | ইসলামী ব্যাংকিং ডিপ্লোমা',
        canonicalPath: path
      });
    } else if (cleanPath === 'pdf-library') {
      setActiveTab('pdf-library');
      updateSEOMetadata({
        title: 'পাঠাগার | ইসলামী ব্যাংকিং ডিপ্লোমা',
        canonicalPath: '/pdf-library'
      });
    } else if (cleanPath.startsWith('subject/')) {
      // Subject hub pages: /subject/101 ... /subject/206.
      const code = cleanPath.split('/')[1];
      setArticleReturnPath(null);
      if (isSubjectCode(code)) {
        setSubjectCode(code);
        setSelectedArticleForRead(null);
        setActiveTab('subject');
        const subj = getSubjectByCode(code);
        updateSEOMetadata({
          title: `কোড ${code} — ${subj?.nameBn} | ইসলামী ব্যাংকিং ডিপ্লোমা`,
          description: `DIB Part ${subj?.part} কোড ${code} (${subj?.nameEn}) — বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর ও সম্পূর্ণ গাইড।`,
          canonicalPath: `/subject/${code}`
        });
      } else {
        handleSelectTabWithFilter('home');
      }
    } else if (cleanPath === 'admin' || cleanPath === 'login') {
      loadSupabase().then((supabase) => supabase.auth.getSession()).then(({ data: { session } }) => {
        const isAuth = Boolean(session);
        setIsAdminAuthenticated(isAuth);
        if (cleanPath === 'admin') {
          if (!isAuth) {
            if (typeof window !== 'undefined') window.history.replaceState(null, '', '/login');
            setActiveTab('login');
          } else {
            setActiveTab('admin');
          }
        } else {
          setActiveTab('login');
        }
        setIsAdminOpen(true);
      });
    } else if (cleanPath === 'medha' || cleanPath.startsWith('medha/')) {
      const slug = cleanPath.split('/')[1] || null;
      if (slug && !isMedhaSlug(slug)) {
        setMedhaSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
      } else {
        setMedhaSlug(slug);
        setActiveTab('medha');
        if (slug) {
          const book = getMedhaBookMetaBySlug(slug);
          updateSEOMetadata({
            title: `${book?.titleBn} — ফ্রি PDF ডাউনলোড | মেধা সিরিজ`,
            description: `${book?.descriptionBn} সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।`,
            canonicalPath: `/medha/${slug}`
          });
        } else {
          updateSEOMetadata({
            title: 'মেধা সিরিজ — বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ফ্রি বই',
            description: 'বিষয়ভিত্তিক প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যার মেধা সিরিজের বই — সব বই সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।',
            canonicalPath: '/medha'
          });
        }
      }
    } else if (cleanPath === 'namaz-somoy' || cleanPath.startsWith('namaz-somoy/')) {
      const city = cleanPath.split('/')[1] || null;
      setNamazCity(city && isPrayerDistrictId(city) ? city : null);
      setActiveTab('namaz-somoy');
      const d = getDistrict(city && isPrayerDistrictId(city) ? city : null);
      updateSEOMetadata({
        title: city && isPrayerDistrictId(city)
          ? `${d.nameBn} জেলার নামাজের সময়, সেহরি ও ইফতারের সময়`
          : `আজকের নামাজের সময় ${d.nameBn} | সেহরি ও ইফতারের সময়`,
        description: `আজকের ফজর, যোহর, আসর, মাগরিব ও এশার ওয়াক্ত, সেহরির শেষ সময় ও ইফতারের সময় — ${d.nameBn} ও বাংলাদেশের সব জেলার জন্য। হানাফী মাযহাব, ফজর ১৮°।`,
        canonicalPath: city && isPrayerDistrictId(city) ? `/namaz-somoy/${city}` : '/namaz-somoy'
      });
    } else if (cleanPath === 'ramadan-calendar-2027') {
      setNamazCity(null);
      setActiveTab('ramadan-calendar-2027');
      updateSEOMetadata({
        title: 'রমজান ক্যালেন্ডার ২০২৭ | সেহরি ও ইফতারের সময়সূচি',
        description: 'রমজান ২০২৭ (১৪৪৮ হিজরি) — ৩০ দিনের সেহরি ও ইফতারের সময়সূচি। ১ রমজান সম্ভাব্য ৯ ফেব্রুয়ারি ২০২৭। চাঁদ দেখা সাপেক্ষে তারিখ বদলাতে পারে।',
        canonicalPath: '/ramadan-calendar-2027'
      });
    } else if (cleanPath === 'dua' || cleanPath.startsWith('dua/')) {
      // Dua library: /dua (hub) and /dua/:slug. Unknown slug → 404,
      // never the hub.
      const slug = cleanPath.split('/')[1] || null;
      if (slug && !isDuaSlug(slug)) {
        setDuaSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
      } else {
        setDuaSlug(slug);
        setActiveTab('dua');
        if (slug) {
          const dua = getDuaIndexBySlug(slug);
          updateSEOMetadata({
            title: `${dua?.titleBn} | দোয়ার ভান্ডার`,
            description: `${dua?.titleBn} — ${dua?.meaning} উৎস: ${dua?.sourceCollection} ${dua?.sourceNumber} (${dua?.sourceGrading})।`,
            canonicalPath: `/dua/${slug}`
          });
        } else {
          updateSEOMetadata({
            title: 'দোয়ার ভান্ডার | প্রতিদিনের দোয়া, আরবি, উচ্চারণ ও অর্থসহ',
            description: 'প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের ২২৯টি যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।',
            canonicalPath: '/dua'
          });
        }
      }
    } else if (cleanPath === 'islamic-names' || cleanPath.startsWith('islamic-names/')) {
      // Islamic names: hub / gender / letter pages. Unknown sub-path → 404,
      // never the hub.
      const subpath = cleanPath.slice('islamic-names'.length).replace(/^\/+/, '');
      const route = resolveNamesRoute(subpath);
      if (!route) {
        setNamesSubpath(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
      } else {
        setNamesSubpath(subpath);
        setActiveTab('islamic-names');
        updateSEOMetadata({
          title: namesRouteTitle(route),
          description: namesRouteDescription(route),
          canonicalPath: namesRouteCanonicalPath(route)
        });
      }
    } else if (cleanPath === 'hajj-umrah' || cleanPath.startsWith('hajj-umrah/')) {
      // Hajj & Umrah guide: /hajj-umrah (hub) and /hajj-umrah/:slug.
      // Unknown slug → 404, never the hub.
      const slug = cleanPath.split('/')[1] || null;
      if (slug && !isHajjStepSlug(slug)) {
        setHajjSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
      } else {
        setHajjSlug(slug);
        setActiveTab('hajj-umrah');
        if (slug) {
          const step = getHajjStepMetaBySlug(slug);
          updateSEOMetadata({
            title: step ? hajjStepTitle(step) : HAJJ_HUB_TITLE,
            description: step ? hajjStepDescription(step) : HAJJ_HUB_DESCRIPTION,
            canonicalPath: step ? hajjStepCanonicalPath(step) : '/hajj-umrah'
          });
        } else {
          updateSEOMetadata({
            title: HAJJ_HUB_TITLE,
            description: HAJJ_HUB_DESCRIPTION,
            canonicalPath: '/hajj-umrah'
          });
        }
      }
    } else if (cleanPath === 'ajker-hadis') {
      setActiveTab('ajker-hadis');
      updateSEOMetadata({
        title: 'আজকের হাদীস | প্রতিদিন ৪টি যাচাই করা হাদীস',
        description: 'প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।',
        canonicalPath: '/ajker-hadis'
      });
    } else if (cleanPath === 'bisoy-ayat-hadis' || cleanPath.startsWith('bisoy-ayat-hadis/')) {
      // Bisoy ayat-hadith: /bisoy-ayat-hadis (hub) and
      // /bisoy-ayat-hadis/:slug. Unknown slug → 404, never the hub.
      const slug = cleanPath.split('/')[1] || null;
      if (slug && !isBisoyTopicSlug(slug)) {
        setBisoySlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
      } else {
        setBisoySlug(slug);
        setActiveTab('bisoy-ayat-hadis');
        if (slug) {
          const topic = getBisoyTopicIndexBySlug(slug);
          updateSEOMetadata({
            title: `${topic?.searchTitle} | বিষয়ভিত্তিক আয়াত ও হাদীস`,
            description: `${topic?.searchTitle} — ${topic?.ayatCount}টি আয়াত ও ${topic?.hadithCount}টি হাদীস, আরবি, অনুবাদ ও যাচাই করা উৎসসহ।`,
            canonicalPath: `/bisoy-ayat-hadis/${slug}`
          });
        } else {
          updateSEOMetadata({
            title: 'বিষয়ভিত্তিক আয়াত ও হাদীস | ৫৩২টি বিষয়ে কুরআন ও হাদীস',
            description: 'বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২টি বিষয়ের সংকলন। ঈমান, তাওহিদ, সালাত, যাকাত, সাওম, হজসহ ১৩টি বিষয় প্রকাশিত — আরবি, অনুবাদ ও যাচাই করা উৎসসহ।',
            canonicalPath: '/bisoy-ayat-hadis'
          });
        }
      }
    } else if (cleanPath === 'exam' || cleanPath.startsWith('exam/')) {
      // MCQ exam portal: /exam (hub) and /exam/:slug. Unknown slug → 404,
      // never the hub.
      const slug = cleanPath.split('/')[1] || null;
      if (slug && !isExamSlug(slug)) {
        setExamSlug(null);
        setActiveTab('not-found');
        updateSEOMetadata({
          title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
          canonicalPath: '/',
          robots: 'noindex, follow'
        });
      } else {
        setExamSlug(slug);
        setActiveTab('exam');
        if (slug) {
          const exam = getExamMetaBySlug(slug);
          updateSEOMetadata({
            title: `${exam?.titleBn} | পরীক্ষা কেন্দ্র`,
            description: `${exam?.descriptionBn} ${toBengaliNumerals(exam?.questionsCount ?? 0)}টি প্রশ্ন · ${toBengaliNumerals(exam?.durationMinutes ?? 0)} মিনিট · পাস ${toBengaliNumerals(exam?.passPercent ?? 0)}%।`,
            canonicalPath: `/exam/${slug}`
          });
        } else {
          updateSEOMetadata({
            title: 'পরীক্ষা কেন্দ্র | MCQ মক টেস্ট, টাইমার ও মেধাতালিকা',
            description: 'যাচাই করা প্রশ্নে MCQ মক টেস্ট — সময় ধরে পরীক্ষা দিন, স্কোর ও সঠিক উত্তর দেখুন, মেধাতালিকায় নিজের জায়গা খুঁজুন। অ্যাকাউন্ট লাগে না।',
            canonicalPath: '/exam'
          });
        }
      }
    } else if (cleanPath.startsWith('diploma/') || cleanPath.startsWith('articles/')) {
      // Article deep links: /diploma/:slug and /articles/:slug. This branch
      // was missing, so these links fell through to handleSelectTabWithFilter
      // with the full path as the tab — an invalid tab that renders a blank
      // page (NTRCA menu bug, 11 Dec 2026: tap NTRCA → empty page, reload
      // showed the article because boot-time syncRouteFromLocation matched
      // it). Mirror syncRouteFromLocation's deep-link logic here.
      const [section, slug] = cleanPath.split('/');
      const matched = articles.find((a) => a.slug === slug || a.id === slug);
      if (matched) {
        setSelectedArticleForRead(matched);
        ensureFullArticleContent(matched);
        setActiveTab(section === 'articles' ? 'articles' : 'diploma');
      } else {
        const matchedRes = resources.find((r) => r.slug === slug || r.id === slug);
        if (matchedRes) {
          setSelectedPdfForPreview(matchedRes);
          setActiveTab('diploma');
        } else if (!resolveDeepLinkArticle(slug, section as 'diploma' | 'articles')) {
          // Already attempted, or genuinely unknown slug: 404, like sync.
          setActiveTab('not-found');
          updateSEOMetadata({
            title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
            canonicalPath: '/',
            robots: 'noindex, follow',
          });
        }
      }
    } else {
      handleSelectTabWithFilter((cleanPath || 'home') as ActiveTab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Multi-facet filtering engine for all PDF resources
  const filteredResources = useMemo(() => {
    return resources.filter((item) => {
      // 1. Text Search Query (normalized: Bengali digits match Latin digits)
      if (searchQuery.trim()) {
        const query = normalizeSearchText(searchQuery.trim());
        const titleBnMatch = searchTextMatches(item.titleBn, query);
        const titleEnMatch = searchTextMatches(item.title, query);
        const descMatch = searchTextMatches(item.description, query) || searchTextMatches(item.descriptionBn, query);
        const subjectMatch = searchTextMatches(item.subject, query) || searchTextMatches(item.subjectBn, query);
        const tagMatch = item.tags.some(t => searchTextMatches(t, query));
        const keyTopicMatch = item.keyTopics?.some(k => searchTextMatches(k, query));
        const yearMatch = searchTextMatches(item.examYear, query);

        if (!titleBnMatch && !titleEnMatch && !descMatch && !subjectMatch && !tagMatch && !keyTopicMatch && !yearMatch) {
          return false;
        }
      }

      // 2. Course / Level Filter
      if (selectedCourse !== 'ALL') {
        if (selectedCourse === 'DIB-General') {
          if (item.course !== 'DIB-1' && item.course !== 'DIB-2' && item.course !== 'DIB-General') return false;
        } else if (item.course !== selectedCourse) {
          return false;
        }
      }

      // 3. Subject Filter
      if (selectedSubject !== 'ALL' && item.subject !== selectedSubject) {
        return false;
      }

      // 4. Exam Year Filter
      if (selectedYear !== 'ALL' && item.examYear !== selectedYear) {
        return false;
      }

      // 5. Exam Session Filter
      if (selectedSession !== 'ALL' && item.examSession !== selectedSession) {
        return false;
      }

      // 6. Category Type Filter
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false;
      }

      // 7. Language Filter
      if (selectedLanguage !== 'ALL' && item.language !== selectedLanguage && item.language !== 'bilingual') {
        return false;
      }

      // 8. Publication Status: Hide drafts from public visitors
      if (item.status === 'draft' || item.isDraft) {
        return false;
      }

      return true;
    });
  }, [
    resources,
    searchQuery,
    selectedCourse,
    selectedSubject,
    selectedYear,
    selectedSession,
    selectedCategory,
    selectedLanguage
  ]);

  // Published resources & articles (Drafts excluded for public views)
  const publishedResources = useMemo(() => {
    return resources.filter(r => r.status !== 'draft' && !r.isDraft);
  }, [resources]);

  const publishedArticles = useMemo(() => {
    return articles.filter(a => a.status !== 'draft' && !a.isDraft);
  }, [articles]);

  // Subjects actually present in the library (English name + Bengali name,
  // one entry per subject, sorted) — the filter must offer what the
  // library really holds; the old static list named legacy subjects no
  // live resource uses, so it could never match anything.
  const librarySubjects = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of publishedResources) {
      const en = (r.subject || '').trim();
      if (!en || seen.has(en)) continue;
      seen.set(en, (r.subjectBn || '').trim());
    }
    return [...seen.entries()]
      .map(([en, bn]) => ({ en, bn }))
      .sort((a, b) => a.en.localeCompare(b.en));
  }, [publishedResources]);

  // HIDDEN 10 Dec 2026 — homepage declutter: the two category sections
  // below are hidden from the homepage, so these lists are unused for now.
  // Restore together with the CategoryArticleSection blocks.
  // const islamicEconomicsArticles = useMemo(() => {
  //   return publishedArticles.filter(a =>
  //     a.menuCategory === 'islamic-economics' || a.category === 'Islamic Economics & Banking'
  //   );
  // }, [publishedArticles]);
  //
  // const islamicWritingArticles = useMemo(() => {
  //   return publishedArticles.filter(a =>
  //     a.menuCategory === 'islamic-essays' ||
  //     (a.author !== 'Admin' && a.category === 'Islamic Economics & Banking')
  //   );
  // }, [publishedArticles]);

  // Bookmarked Resources
  const bookmarkedResources = useMemo(() => {
    return resources.filter(r => bookmarks.includes(r.id) && r.status !== 'draft' && !r.isDraft);
  }, [resources, bookmarks]);

  // Font size class mapping
  const fontSizeClass = {
    sm: 'reader-size-sm',
    base: 'reader-size-base',
    lg: 'reader-size-lg',
    xl: 'reader-size-xl'
  }[fontSize];

  return (
    <div className={`min-h-screen flex flex-col bg-[#F8FAF5] text-stone-900 selection:bg-emerald-100 selection:text-emerald-900 font-sans overflow-x-hidden ${fontSizeClass}`}>
      {/* Navigation Header with Reading Mode Tools & Organized Categories */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleSelectTabWithFilter}
        onNavigateUrl={handleNavigateUrl}
        lang={lang}
        setLang={setLang}
        openAdminModal={() => setIsAdminOpen(true)}
        openBlueprintModal={() => setIsBlueprintOpen(true)}
        bookmarkedCount={bookmarks.length}
        openBookmarks={() => setIsBookmarksDrawerOpen(true)}
        siteName={settings.siteName}
        siteNameBn={settings.siteNameBn}
        isAdminVisible={isAdminAuthenticated}
        theme={theme}
        onThemeChange={handleThemeChange}
        fontSize={fontSize}
        onFontSizeChange={handleFontSizeChange}
        articles={publishedArticles}
      />

      {/* Neat Information Strip below Header: Hijri Date, Bengali Date & District-wise Prayer Times */}
      <PrayerAndDateStrip
        onOpenCalendarModal={() => setIsCalendarModalOpen(true)}
        onOpenPrayerTimesModal={() => setIsPrayerModalOpen(true)}
        lang={lang}
        hidePrayerControls={activeTab === 'home' && !selectedArticleForRead}
      />

      {/* Main View Router */}
      <main className="flex-1">
        {isResolvingDeepLink ? (
          /* Article skeleton — a deep link renders the article shell at
             once (cover + title + body space reserved) instead of a
             spinner, so the footer starts below the fold and does not
             jump when the article lands (PERF-2). The 404 verdict still
             waits for the single-article fetch to settle, and the fetch
             itself still has its 5s timeout race. */
          <ArticleDetailSkeleton />
        ) : isLoadingData ? (
          /* Loading screen — shown instead of the homepage while the live
             data is still arriving, so a deep link never looks like the
             wrong page for the first ~5 seconds. An independent watchdog
             guarantees this screen can never stay up forever. */
          <div className="max-w-2xl mx-auto px-4 py-24 text-center font-bengali">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
            <p className="text-base font-bold text-stone-900">লোড হচ্ছে…</p>
            <p className="text-xs text-stone-500 mt-1">
              {lang === 'bn' ? 'কনটেন্ট লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন।' : 'Loading content, please wait.'}
            </p>
          </div>
        ) : (
          <>
            {isDataStale && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 font-bengali">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  <span>
                    {lang === 'bn'
                      ? 'সাময়িকভাবে সংরক্ষিত (cached) কনটেন্ট দেখানো হচ্ছে — লাইভ ডাটা লোড হয়নি।'
                      : 'Showing temporarily cached content — live data could not be loaded.'}
                  </span>
                  <button
                    onClick={() => loadAllData({ background: true })}
                    className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 font-semibold text-amber-900 transition-colors cursor-pointer"
                  >
                    {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Try again'}
                  </button>
                </div>
              </div>
            )}
        {/* STANDALONE ARTICLE / STUDY GUIDE VIEW WITH DISTINCT PERMANENT URL */}
        {selectedArticleForRead ? (
          <Suspense fallback={<ArticleDetailSkeleton />}>
          <ArticleDetailView
            article={selectedArticleForRead}
            onBack={handleCloseArticle}
            allResources={publishedResources}
            onOpenResource={handlePreviewResource}
            onNavigateUrl={handleNavigateUrl}
            allArticles={publishedArticles}
            onOpenArticle={handleOpenArticle}
            // Edit is an admin-only action: never hand the callback to visitors.
            onEditArticle={isAdminAuthenticated ? (art) => {
              setEditingArticleForEditor(art);
              setIsContentEditorOpen(true);
            } : undefined}
            isAdmin={isAdminAuthenticated}
            lang={lang}
            // True while this article's full body is being fetched for
            // an in-app open from a light list row (PERF-2).
            bodyLoading={bodyLoadingSlug === selectedArticleForRead.slug}
          />
          </Suspense>
        ) : (
          <>
            {/* 1. HOMEPAGE VIEW */}
            {activeTab === 'home' && (
              <>
                {/* 0. Prayer times card FIRST (owner's order 8 Dec 2026) — today's
                    Sehri/Iftar + next-waqt countdown, visible the moment the
                    homepage opens, before the hero. */}
                <PrayerTimesHomeCard lang={lang} onNavigateUrl={handleNavigateUrl} />

                {/* 1. Light hero: short title, search bar, quick chips.
                    MOVED 12 Dec 2026 (owner order): search/hero right after
                    the prayer-times card, before Medha and DIB subjects. */}
                <HeroSection
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  selectedYear={selectedYear}
                  setSelectedYear={setSelectedYear}
                  selectedCourse={selectedCourse}
                  setSelectedCourse={setSelectedCourse}
                  onExploreClick={() => handleNavigateUrl('/pdf-library')}
                  onNavigateTab={(tab) => handleSelectTabWithFilter(tab)}
                  onOpenArticle={handleOpenArticle}
                  onOpenSubject={(code) => handleNavigateUrl(`/subject/${code}`)}
                  totalResourcesCount={publishedResources.length}
                  totalArticlesCount={publishedArticles.length}
                  lang={lang}
                  resources={publishedResources}
                  articles={publishedArticles}
                />



                {/* 2a. Daily Quiz card — HIDDEN 4 Dec 2026 (quiz paused for now).
                    To restore: re-import QuizHomeCard from './components/DailyQuiz'
                    and uncomment the block below. The /quiz route itself still works. */}
                {/* <QuizHomeCard
                  lang={lang}
                  onOpenQuiz={() => handleNavigateUrl('/quiz')}
                /> */}

                {/* 2b. Slim live-stats strip — real counts, never hardcoded */}
                <p className="text-center text-[11px] sm:text-xs text-stone-500 bg-white border-b border-stone-100 py-2.5 px-4 font-bengali">
                  {lang === 'bn'
                    ? `${toBengaliNumerals(12)} সাবজেক্ট · ${toBengaliNumerals(publishedArticles.length)}+ আর্টিকেল ও বই · ${toBengaliNumerals(publishedResources.filter((r) => hasRealPdfFile(r.pdfFileUrl)).length)}+ ফ্রি PDF · পার্ট ১ সম্পূর্ণ ফ্রি`
                    : `12 subjects · ${publishedArticles.length}+ articles & books · ${publishedResources.filter((r) => hasRealPdfFile(r.pdfFileUrl)).length}+ free PDFs · Part 1 completely free`}
                </p>

                {/* 2c. (moved 8 Dec 2026 — PrayerTimesHomeCard is now section 0, first on the page) */}

                {/* Medha series free-books band — 12 Dec 2026 owner order: after prayer times + search/hero,
                    DIB subjects below it. Promo reel sends people here. */}
                <Suspense fallback={<HomeSectionFallback minHeight={360} />}><MedhaHomeSection lang={lang} onNavigateUrl={handleNavigateUrl} /></Suspense>
                {/* DIB subject cards (Part 1 / Part 2) — right after Medha, owner order 12 Dec 2026 */}
                <Suspense fallback={<HomeSectionFallback minHeight={420} />}>
                <SubjectCardsSection
                  articles={publishedArticles}
                  onOpenSubject={(code) => handleNavigateUrl(`/subject/${code}`)}
                  lang={lang}
                />
                </Suspense>

                {/* 3. Dua library band — MOVED DOWN 10 Dec 2026 (declutter):
                    was 0a directly under the prayer card; now sits after the
                    core DIB content so the homepage opens with prayer + hero
                    + subjects first. Gold-green gradient card kept. */}
                <Suspense fallback={<HomeSectionFallback minHeight={300} />}><DuaHomeSection lang={lang} onNavigateUrl={handleNavigateUrl} /></Suspense>

                {/* 4. Today's hadith band — directly below the dua band.
                    MOVED DOWN 10 Dec 2026 with the dua band (was 0b).
                    Emerald tint (was the same gold gradient as Dua). */}
                <Suspense fallback={<HomeSectionFallback minHeight={260} />}><HadithHomeSection lang={lang} onNavigateUrl={handleNavigateUrl} /></Suspense>

                {/* Deen Qissa highlight banner — 29 Dec 2026, owner mockup:
                    dark emerald card promoting the YouTube channel, right
                    after the hadith band, before Highlighted Articles. */}
                <Suspense fallback={<HomeSectionFallback minHeight={420} />}><DeenQissaBanner lang={lang} /></Suspense>

                {/* HIDDEN 10 Dec 2026 — homepage declutter, owner order:
                    IslamicNamesHomeSection removed from the homepage for now.
                    /islamic-names route + Navbar link stay live. To restore:
                    re-import IslamicNamesHomeSection and uncomment below. */}
                {/* <IslamicNamesHomeSection lang={lang} onNavigateUrl={handleNavigateUrl} /> */}

                {/* HIDDEN 10 Dec 2026 — homepage declutter, owner order:
                    HajjUmrahHomeSection removed from the homepage for now
                    (Hajj is May 2027 — not needed on the homepage yet).
                    /hajj-umrah route + Navbar link stay live. To restore:
                    re-import HajjUmrahHomeSection and uncomment below. */}
                {/* <HajjUmrahHomeSection lang={lang} onNavigateUrl={handleNavigateUrl} /> */}

                {/* RESTORED 11 Dec 2026, owner order: Highlighted Articles
                    back on the homepage right after Hadith. The NTRCA
                    question-bank article is now featured, so it leads the
                    section (newest featured, 9 Dec 2026). */}
                <Suspense fallback={<HomeSectionFallback minHeight={480} />}>
                <HighlightedArticlesSection
                  articles={publishedArticles}
                  onOpenArticle={handleOpenArticle}
                  onNavigateUrl={handleNavigateUrl}
                  lang={lang}
                  dataReady={isLiveDataReady}
                />
                </Suspense>

                {/* HIDDEN 10 Dec 2026 — homepage declutter, owner order:
                    RecentArticlesSection removed — exact duplicate of the
                    job-circulars band below: the 3 newest articles are all
                    Job Circulars (10 Dec 2026), the same 3 rows, same order. */}
                {/* <RecentArticlesSection
                  articles={publishedArticles}
                  onOpenArticle={handleOpenArticle}
                  onNavigateUrl={handleNavigateUrl}
                  lang={lang}
                /> */}

                {/* HIDDEN 10 Dec 2026 — homepage declutter, owner order:
                    Islamic Economics category section removed from the
                    homepage (6 live articles — heavy block). Articles stay
                    live in /articles + subject hubs. To restore: re-import
                    CategoryArticleSection and uncomment below. */}
                {/* <CategoryArticleSection
                  id="islamic-economics"
                  eyebrow={lang === 'bn' ? 'ইসলামী অর্থনীতি' : 'Islamic Economics'}
                  title={lang === 'bn' ? 'ইসলামী অর্থনীতি' : 'Islamic Economics'}
                  intro={lang === 'bn'
                    ? 'প্রচলিত অর্থনীতির পাশাপাশি ইসলামী অর্থনীতির মূল ধারণাগুলো — সাবজেক্ট ও টপিক অনুযায়ী সাজানো।'
                    : 'The core ideas of Islamic economics alongside conventional economics — arranged by subject and topic.'}
                  articles={islamicEconomicsArticles}
                  onOpenArticle={handleOpenArticle}
                  onNavigateUrl={handleNavigateUrl}
                  viewAllHref="/articles?menu=islamic-economics"
                  viewAllLabel={lang === 'bn' ? 'সব দেখুন' : 'View All'}
                  variant="cards"
                  lang={lang}
                /> */}

                {/* HIDDEN 10 Dec 2026 — homepage declutter, owner order:
                    Islamic Writing category section removed from the homepage
                    (3 live articles — heavy block). Articles stay live in
                    /articles + subject hubs. To restore: re-import
                    CategoryArticleSection and uncomment below. */}
                {/* <CategoryArticleSection
                  id="islamic-writings"
                  eyebrow={lang === 'bn' ? 'ইসলামী লেখা' : 'Islamic Writings'}
                  title={lang === 'bn' ? 'ইসলামী লেখা' : 'Islamic Writings'}
                  intro={lang === 'bn'
                    ? 'ডিপ্লোমার পাঠ্যবইয়ের বাইরে ইসলামি ব্যাংকিং ও অর্থনীতি নিয়ে প্রবন্ধ ও অতিথি লেখা — পড়ুন, আর নিজেও লিখুন।'
                    : 'Essays and guest writing on Islamic banking and economics, beyond the diploma textbooks — read, and write yourself too.'}
                  articles={islamicWritingArticles}
                  onOpenArticle={handleOpenArticle}
                  onNavigateUrl={handleNavigateUrl}
                  onOpenSubject={(code) => handleNavigateUrl(`/subject/${code}`)}
                  viewAllHref="/articles?menu=islamic-essays"
                  viewAllLabel={lang === 'bn' ? 'সব দেখুন' : 'View All'}
                  variant="rows"
                  hubLinks={[
                    {
                      code: '101',
                      description: lang === 'bn'
                        ? 'টপিকভিত্তিক লেখা — বিকল্প আর্থিক ব্যবস্থা, সুকুক ও তাকাফুল নিয়ে সাজানো লেখা — কোড ১০১ হাবে'
                        : 'Topic-wise writing — Alternative Financial System, Sukuk and Takaful, arranged in the Code 101 hub',
                    },
                    {
                      code: '106',
                      description: lang === 'bn'
                        ? 'টপিকভিত্তিক লেখা — মুদারাবা, মুশারাকা ও রিবা বনাম মুনাফা নিয়ে সাজানো লেখা — কোড ১০৬ হাবে'
                        : 'Topic-wise writing — Mudaraba, Musharaka and Riba vs Profit, arranged in the Code 106 hub',
                    },
                  ]}
                  showSubmitNote
                  lang={lang}
                /> */}

                {/* 5. Recent Job Circulars: up to 3 newest "নিয়োগ বিজ্ঞপ্তি" articles; hidden entirely when none yet */}
                <Suspense fallback={<HomeSectionFallback minHeight={300} />}>
                <JobCircularsHomeSection
                  articles={publishedArticles}
                  onOpenArticle={handleOpenArticle}
                  onNavigateUrl={handleNavigateUrl}
                  lang={lang}
                  dataReady={isLiveDataReady}
                />
                </Suspense>

                {/* REMOVED 12 Dec 2026, owner order: শিক্ষা সংবাদ section off
                    the homepage. /education-news route + articles stay live. */}

                {/* REMOVED 11 Dec 2026, owner order: PDF library strip off
                    the homepage (it duplicated the PDF library page).
                    /pdf-library route + Navbar link stay live. */}

                {/* HIDDEN 10 Dec 2026 — homepage declutter, owner order:
                    HomeLinkBlock ("আরও দেখুন" SEO link dump) removed from
                    the homepage — visible noise, not content. The links
                    still exist in the sitemap, llms.txt and the Googlebot
                    prerender (api/og.js buildHomeBody). To restore:
                    re-import HomeLinkBlock and uncomment below. */}
                {/* <HomeLinkBlock lang={lang} /> */}

                {/* 8. Write for Us banner — guest-writing invite (last, slim) */}
                <Suspense fallback={<HomeSectionFallback minHeight={140} />}>
                <WriteForUsBanner
                  onNavigateUrl={handleNavigateUrl}
                  lang={lang}
                />
                </Suspense>
              </>
            )}

        {/* Subject hub pages: /subject/101 ... /subject/206 */}
        {activeTab === 'subject' && subjectCode && (
          <Suspense fallback={<LazyViewFallback />}>
          <SubjectHubPage
            code={subjectCode}
            articles={publishedArticles}
            resources={publishedResources}
            onOpenArticle={(art) => handleOpenArticle(art, `/subject/${subjectCode}`)}
            onNavigateUrl={handleNavigateUrl}
            lang={lang}
          />
          </Suspense>
        )}

        {/* 2. DEDICATED PRACTICE & MOCK TEST MODE */}
        {activeTab === 'mock-test' && (
          <Suspense fallback={<LazyViewFallback />}>
            <PracticeMockTest
              lang={lang}
              onBackToLibrary={() => setActiveTab('pdf-library')}
            />
          </Suspense>
        )}

        {/* 2b. DAILY QUIZ */}
        {activeTab === 'quiz' && (
          <Suspense fallback={<LazyViewFallback />}>
          <DailyQuiz
            lang={lang}
            onBackToHome={() => handleSelectTabWithFilter('home')}
          />
          </Suspense>
        )}

        {/* 3. DEDICATED BOOKMARKS VIEW */}
        {activeTab === 'bookmarks-view' && (
          <Suspense fallback={<LazyViewFallback />}>
            <BookmarksView
              resources={resources}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
              onPreview={handlePreviewResource}
              onDownloadIncrement={handleDownloadIncrement}
              completedIds={completedIds}
              onToggleComplete={handleToggleComplete}
              onBackToLibrary={() => setActiveTab('pdf-library')}
              lang={lang}
            />
          </Suspense>
        )}

        {/* 4. DEDICATED FAQ SECTION */}
        {activeTab === 'faq' && (
          <Suspense fallback={<LazyViewFallback />}>
          <FaqSection
            lang={lang}
            onContactClick={() => setActiveTab('contact')}
          />
          </Suspense>
        )}

        {/* 4b. JOB CIRCULARS LIST PAGE */}
        {activeTab === 'job-circulars' && (
          <Suspense fallback={<LazyViewFallback />}>
          <JobCircularsPage
            articles={publishedArticles}
            onOpenArticle={handleOpenArticle}
            onNavigateUrl={handleNavigateUrl}
            lang={lang}
          />
          </Suspense>
        )}

        {/* 4c. EDUCATION NEWS LIST PAGE */}
        {activeTab === 'education-news' && (
          <Suspense fallback={<LazyViewFallback />}>
          <EducationNewsPage
            articles={publishedArticles}
            onOpenArticle={handleOpenArticle}
            onNavigateUrl={handleNavigateUrl}
            lang={lang}
          />
          </Suspense>
        )}

        {/* 5. PDF LIBRARY / SPECIFIC CATEGORY TAB VIEWS */}
        {(activeTab === 'diploma' || 
          activeTab === 'banking' || 
          activeTab === 'previous-questions' || 
          activeTab === 'islamic-studies' || 
          activeTab === 'quran-hadith' || 
          activeTab === 'fiqh-fatwa' || 
          activeTab === 'pdf-library') && (
          <div ref={librarySectionRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 font-bengali">
            {/* Header info */}
            <div className="mb-6 border-b border-stone-200 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                  {lang === 'bn' ? 'বিভাগ অনুযায়ী ব্রাউজ করুন' : 'Category Archive'}
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
                  {activeTab === 'diploma' && (lang === 'bn' ? 'ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB)' : 'Diploma in Islamic Banking')}
                  {activeTab === 'banking' && (lang === 'bn' ? 'ইসলামী ব্যাংকিং ও অর্থায়ন নীতিমালা' : 'Islamic Banking & Finance Principles')}
                  {activeTab === 'previous-questions' && (lang === 'bn' ? 'বিগত বছরের প্রশ্নপত্র ও সমাধান (২০১৮–২০২৬)' : 'Previous Year Questions & Solutions')}
                  {activeTab === 'islamic-studies' && (lang === 'bn' ? 'ইসলামী শিক্ষা ও অর্থনীতি' : 'Islamic Studies & Economics')}
                  {activeTab === 'quran-hadith' && (lang === 'bn' ? 'কুরআন ও হাদিসে অর্থনৈতিক নীতিমালা' : 'Quran & Hadith on Commercial Integrity')}
                  {activeTab === 'fiqh-fatwa' && (lang === 'bn' ? 'ফিকহুল মুআমালাত ও ফতোয়া সংকলন' : 'Fiqh al-Muamalat & Shariah Resolutions')}
                  {activeTab === 'pdf-library' && (lang === 'bn' ? 'সম্পূর্ণ উন্মুক্ত পিডিএফ লাইব্রেরি' : 'Master Digital PDF Archive')}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('home')}
                  className="text-xs text-stone-600 hover:text-emerald-800 font-medium"
                >
                  ← {lang === 'bn' ? 'মূল হোমে ফিরে যান' : 'Back to Home'}
                </button>
              </div>
            </div>

            {/* Dedicated DIB Exam Papers organized by year with Mark as Read for previous questions */}
            {activeTab === 'previous-questions' && (
              <div className="mb-10">
                <Suspense fallback={<HomeSectionFallback minHeight={320} />}>
                <DiplomaExamSection
                  resources={publishedResources}
                  onPreview={handlePreviewResource}
                  onDownloadIncrement={handleDownloadIncrement}
                  bookmarks={bookmarks}
                  onToggleBookmark={handleToggleBookmark}
                  lang={lang}
                  completedIds={completedIds}
                  onToggleComplete={handleToggleComplete}
                />
                </Suspense>
              </div>
            )}

            {/* Filter toolbar */}
            <div className="mb-6">
              <Suspense fallback={<HomeSectionFallback minHeight={120} />}>
              <ResourceFilters
                selectedCourse={selectedCourse}
                setSelectedCourse={setSelectedCourse}
                selectedSubject={selectedSubject}
                setSelectedSubject={setSelectedSubject}
                selectedYear={selectedYear}
                setSelectedYear={setSelectedYear}
                selectedSession={selectedSession}
                setSelectedSession={setSelectedSession}
                selectedLanguage={selectedLanguage}
                setSelectedLanguage={setSelectedLanguage}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                onReset={handleResetFilters}
                activeFilterCount={activeFilterCount}
                subjects={librarySubjects}
                lang={lang}
              />
              </Suspense>
            </div>

            {/* Active search-query chip — the library silently inherits
                the hero search query, so show it with a way to clear it */}
            {searchQuery.trim() && (
              <div className="mb-4">
                <button
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                  aria-label={lang === 'bn' ? 'অনুসন্ধান মুছুন' : 'Clear search'}
                >
                  <span>{lang === 'bn' ? `খুঁজছেন: ${searchQuery.trim()}` : `Searching: ${searchQuery.trim()}`}</span>
                  <span aria-hidden="true" className="text-sm leading-none">✕</span>
                </button>
              </div>
            )}

            {/* Resources Grid */}
            {filteredResources.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Suspense fallback={<HomeSectionFallback minHeight={320} />}>
                {filteredResources.map((res) => (
                  <PdfCard
                    key={res.id}
                    resource={res}
                    onPreview={handlePreviewResource}
                    onDownloadIncrement={handleDownloadIncrement}
                    isBookmarked={bookmarks.includes(res.id)}
                    onToggleBookmark={handleToggleBookmark}
                    lang={lang}
                    isCompleted={completedIds.includes(res.id)}
                    onToggleComplete={handleToggleComplete}
                  />
                ))}
                </Suspense>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center max-w-lg mx-auto shadow-xs">
                <Search className="w-10 h-10 text-stone-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-stone-900 mb-1">
                  {lang === 'bn' ? 'কোনো রিসোর্স পাওয়া যায়নি' : 'No Resources Found'}
                </h3>
                <p className="text-xs text-stone-500 mb-4 font-bengali">
                  {lang === 'bn'
                    ? 'এই ক্যাটাগরিতে আপনার নির্বাচিত ফিল্টারে কোনো ফাইল পাওয়া যায়নি।'
                    : 'No documents match your active filters in this category.'}
                </p>
                <button
                  onClick={handleResetFilters}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                >
                  {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* 6. ARTICLES STANDALONE VIEW */}
        {activeTab === 'articles' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 font-bengali">
            <Suspense fallback={<LazyViewFallback />}>
            <ArticlesSection
              articles={publishedArticles}
              resources={publishedResources}
              onOpenArticle={handleOpenArticle}
              onWriteArticle={isAdminAuthenticated ? () => {
                setEditingArticleForEditor(null);
                setIsContentEditorOpen(true);
              } : undefined}
              lang={lang}
              menuFilter={articleMenuFilter}
              onSelectMenuFilter={(m) => {
                const targetUrl = m ? `/articles?menu=${m}` : '/articles';
                handleNavigateUrl(targetUrl);
              }}
            />
            </Suspense>
          </div>
        )}

        {/* 7. INFORMATIONAL & LEGAL PAGES */}
        {(activeTab === 'about' || activeTab === 'contact' || activeTab === 'submit-article' || activeTab === 'privacy' || activeTab === 'disclaimer') && (
          <Suspense fallback={<LazyViewFallback />}>
            <InformationalPages
              page={activeTab}
              settings={settings}
              lang={lang}
            />
          </Suspense>
        )}

        {/* 8. ZAKAT CALCULATOR VIEW */}
        {activeTab === 'zakat-calculator' && (
          <Suspense fallback={<LazyViewFallback />}>
            <ZakatCalculator lang={lang} onNavigateUrl={handleNavigateUrl} settings={settings} />
          </Suspense>
        )}

        {/* 8a. NAMAZ TIMES + RAMADAN CALENDAR VIEWS */}
        {activeTab === 'namaz-somoy' && (
          <Suspense fallback={<LazyViewFallback />}>
            <NamazSomoyPage lang={lang} initialDistrictId={namazCity} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}
        {activeTab === 'ramadan-calendar-2027' && (
          <Suspense fallback={<LazyViewFallback />}>
            <RamadanCalendarPage lang={lang} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}

        {/* 8b. DUA LIBRARY VIEWS */}
        {activeTab === 'dua' && (
          <Suspense fallback={<LazyViewFallback />}>
            <DuaLibraryPage lang={lang} slug={duaSlug} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}

        {/* 8b2. ISLAMIC NAMES VIEWS */}
        {activeTab === 'islamic-names' && (
          <Suspense fallback={<LazyViewFallback />}>
            <IslamicNamesPage lang={lang} subpath={namesSubpath} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}

        {/* 8b3. HAJJ & UMRAH GUIDE VIEWS */}
        {activeTab === 'hajj-umrah' && (
          <Suspense fallback={<LazyViewFallback />}>
            <HajjUmrahPage lang={lang} slug={hajjSlug} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}

        {/* 8c. DAILY HADITH + BISOY AYAT-HADITH VIEWS */}
        {activeTab === 'ajker-hadis' && (
          <Suspense fallback={<LazyViewFallback />}>
            <DailyHadithPage lang={lang} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}
        {activeTab === 'bisoy-ayat-hadis' && (
          <Suspense fallback={<LazyViewFallback />}>
            <BisoyHadithPage lang={lang} slug={bisoySlug} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}

        {/* 8d. MCQ EXAM PORTAL VIEWS — /exam (hub) and /exam/:slug.
            Unknown slugs 404 in the router, so examSlug here always
            resolves; the fallback to the hub is a belt-and-braces guard. */}
        {activeTab === 'exam' && (
          <Suspense fallback={<LazyViewFallback />}>
            {examSlug && isExamSlug(examSlug) ? (
              <ExamPage key={examSlug} slug={examSlug} lang={lang} onNavigateUrl={handleNavigateUrl} />
            ) : (
              <ExamHubPage lang={lang} onNavigateUrl={handleNavigateUrl} />
            )}
          </Suspense>
        )}

        {/* 8e. MEDHA SERIES VIEWS — /medha hub + /medha/:slug */}
        {activeTab === 'medha' && (
          <Suspense fallback={<div className="min-h-[1800px]" aria-hidden="true" />}>
            <MedhaPage slug={medhaSlug} lang={lang} onNavigateUrl={handleNavigateUrl} />
          </Suspense>
        )}

        {/* 8. 404 NOT FOUND VIEW */}
        {activeTab === 'not-found' && (
          <div className="max-w-2xl mx-auto px-4 py-16 text-center font-bengali">
            <div className="bg-white rounded-2xl border border-stone-200 p-8 sm:p-12 shadow-sm">
              <div className="text-4xl sm:text-5xl font-extrabold text-[#047857] mb-2 tracking-tight">৪০৪</div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold mb-4">
                {lang === 'bn' ? 'পৃষ্ঠাটি পাওয়া যায়নি' : 'Page Not Found'}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mb-2">
                {lang === 'bn' ? 'দুঃখিত! এই পেজটি খুঁজে পাওয়া যায়নি' : 'Sorry! This page could not be found'}
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 mb-6 max-w-md mx-auto">
                {lang === 'bn'
                  ? 'আপনি যে লিংকটি অনুসন্ধান করছেন তা পরিবর্তিত হয়েছে অথবা পৃষ্ঠাটির অস্তিত্ব নেই। নিচের লিংকগুলো থেকে কাঙ্ক্ষিত তথ্য খুঁজে নিন।'
                  : 'The link you visited might be broken or removed. Please explore our library using the links below.'}
              </p>

              <button
                onClick={() => {
                  setActiveTab('home');
                  if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer"
              >
                ← {lang === 'bn' ? 'মূল হোমপেজে ফিরে যান' : 'Back to Home'}
              </button>

              <div className="mt-8 pt-6 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                <button
                  onClick={() => {
                    setActiveTab('diploma');
                    if (typeof window !== 'undefined') window.history.pushState(null, '', '/diploma');
                  }}
                  className="p-3 rounded-xl bg-stone-50 hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs font-medium text-stone-800 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'ডিআইবি সিলেবাস ও নোট' : 'DIB Syllabus & Notes'}</span>
                  <span>→</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('previous-questions');
                    if (typeof window !== 'undefined') window.history.pushState(null, '', '/previous-questions');
                  }}
                  className="p-3 rounded-xl bg-stone-50 hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs font-medium text-stone-800 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'বিগত প্রশ্নব্যাংক (২০১৮–২৪)' : 'Past Question Bank'}</span>
                  <span>→</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('pdf-library');
                    if (typeof window !== 'undefined') window.history.pushState(null, '', '/pdf-library');
                  }}
                  className="p-3 rounded-xl bg-stone-50 hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs font-medium text-stone-800 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'উন্মুক্ত পিডিএফ লাইব্রেরি' : 'Open PDF Library'}</span>
                  <span>→</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('banking');
                    if (typeof window !== 'undefined') window.history.pushState(null, '', '/banking');
                  }}
                  className="p-3 rounded-xl bg-stone-50 hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs font-medium text-stone-800 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'ইসলামিক ব্যাংকিং ও অর্থায়ন' : 'Islamic Banking & Finance'}</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>
        )}
          </>
        )}
          </>
        )}
      </main>

      {/* Bookmarks Quick Drawer Modal */}
      {isBookmarksDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-end font-bengali">
          <div 
            className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl p-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 mb-4">
              <div className="flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-emerald-800 fill-current" />
                <h3 className="font-bold text-stone-900 text-base">
                  {lang === 'bn' ? 'বুকমার্ককৃত রিসোর্সসমূহ' : 'Bookmarked PDF Resources'}
                </h3>
              </div>
              <button
                onClick={() => setIsBookmarksDrawerOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookmarkedResources.length > 0 ? (
              <div className="space-y-3 flex-1 overflow-y-auto">
                <div className="flex items-center justify-between text-xs text-stone-500 pb-2">
                  <span>{bookmarkedResources.length} {lang === 'bn' ? 'টি আইটেম সংরক্ষিত' : 'items saved'}</span>
                  <button
                    onClick={() => {
                      setIsBookmarksDrawerOpen(false);
                      setActiveTab('bookmarks-view');
                    }}
                    className="text-emerald-800 font-semibold hover:underline"
                  >
                    {lang === 'bn' ? 'পূর্ণাঙ্গ পেজে দেখুন' : 'Open Full Page'} →
                  </button>
                </div>
                {bookmarkedResources.map(res => (
                  <div
                    key={res.id}
                    className="p-3 bg-stone-50 rounded-xl border border-stone-200 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-[11px] text-emerald-800 font-semibold mb-1">
                      {res.examYear} · {res.course}
                    </div>
                    <div className="text-xs font-bold text-stone-900 mb-2">
                      {lang === 'bn' ? res.titleBn : res.title}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-200/60 text-xs">
                      <button
                        onClick={() => {
                          setIsBookmarksDrawerOpen(false);
                          handlePreviewResource(res);
                        }}
                        className="text-emerald-800 font-semibold hover:underline"
                      >
                        {lang === 'bn' ? 'প্রিভিউ দেখুন' : 'Quick Preview'}
                      </button>
                      <button
                        onClick={() => handleToggleBookmark(res.id)}
                        className="text-red-600 text-[11px] hover:underline"
                      >
                        {lang === 'bn' ? 'মুছে ফেলুন' : 'Remove'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-stone-400 text-xs flex-1 flex flex-col items-center justify-center">
                <Bookmark className="w-10 h-10 mb-2 opacity-40 text-stone-400" />
                <p>{lang === 'bn' ? 'আপনার কোনো বুকমার্ক সংরক্ষিত নেই।' : 'No resources bookmarked yet.'}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALS */}
      {/* 1. PDF Viewer Modal */}
      {selectedPdfForPreview && (
        <Suspense fallback={null}>
          <PdfViewerModal
            resource={selectedPdfForPreview}
            onClose={() => setSelectedPdfForPreview(null)}
            onDownloadIncrement={handleDownloadIncrement}
            isBookmarked={bookmarks.includes(selectedPdfForPreview.id)}
            onToggleBookmark={handleToggleBookmark}
            allResources={resources}
            onSelectRelated={(r) => handlePreviewResource(r)}
            lang={lang}
          />
        </Suspense>
      )}

      {/* 2. Content Writer / Editor Modal (Keywords, Thumbnails & Distinct Slug URL) */}
      {/* Guarded by isContentEditorOpen so the editor chunk only downloads when actually opened. */}
      {isContentEditorOpen && (
        <Suspense fallback={null}>
          <ContentEditorModal
            isOpen={isContentEditorOpen}
            onClose={() => setIsContentEditorOpen(false)}
            onArticleSaved={(savedArticle) => {
              loadAllData({ background: true });
              handleOpenArticle(savedArticle);
            }}
            existingArticle={editingArticleForEditor}
            lang={lang}
          />
        </Suspense>
      )}

      {/* 3. Admin Panel Modal (Supabase Auth Protected) */}
      {isAdminOpen && (
        <Suspense fallback={null}>
          <AdminPanel
            resources={resources}
            articles={articles}
            settings={settings}
            onRefreshData={loadAllData}
            onClose={() => {
              setIsAdminOpen(false);
              if (activeTab === 'admin' || activeTab === 'login') {
                setActiveTab('home');
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
              }
            }}
            lang={lang}
            onAuthChange={(auth) => setIsAdminAuthenticated(auth)}
            onPreviewResource={handlePreviewResource}
          />
        </Suspense>
      )}

      {/* 4. WordPress Architecture Blueprint Modal */}
      {isBlueprintOpen && (
        <Suspense fallback={null}>
          <WordPressArchitectureModal
            onClose={() => setIsBlueprintOpen(false)}
            lang={lang}
          />
        </Suspense>
      )}

      {/* 5. Islamic & Bengali Calendar Utility Modal */}
      {isCalendarModalOpen && (
        <Suspense fallback={null}>
          <IslamicCalendarModal
            onClose={() => setIsCalendarModalOpen(false)}
            lang={lang}
          />
        </Suspense>
      )}

      {/* 6. Bangladesh District-wise Hanafi Prayer Times Modal */}
      {isPrayerModalOpen && (
        <Suspense fallback={null}>
          <PrayerTimesModal
            onClose={() => setIsPrayerModalOpen(false)}
            lang={lang}
          />
        </Suspense>
      )}

      {/* Footer */}
      <Footer
        setActiveTab={handleSelectTabWithFilter}
        openBlueprintModal={() => setIsBlueprintOpen(true)}
        settings={settings}
        lang={lang}
        onSecretAdminTrigger={handleSecretAdminTrigger}
        totalVisitors={totalVisitors}
      />
    </div>
  );
}
