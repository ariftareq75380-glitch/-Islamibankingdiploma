import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, X, GraduationCap, ArrowRight, FileText, PenLine } from 'lucide-react';
import { PdfResource, Article, ActiveTab } from '../types';
import { normalizeSearchText, searchTextMatches } from '../utils/searchNormalize';
import { searchArticleSlugs } from '../utils/articleSearch';
import { SUBJECTS, TOPIC_TO_SUBJECT } from '../data/subjects';
import { hasRealPdfFile } from '../utils/pdfUtils';
import { toBengaliNumerals } from '../utils/dateUtils';

type SuggestionType = 'subject' | 'topic' | 'section' | 'year' | 'paper' | 'article';

interface Suggestion {
  title: string;
  type: SuggestionType;
  queryToSet: string;
  badge: string;
  article?: Article;
  subjectCode?: string;
  targetId?: string;
}

interface HeroSectionProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedYear: string;
  setSelectedYear: (year: string) => void;
  selectedCourse: string;
  setSelectedCourse: (course: string) => void;
  onExploreClick: () => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  onOpenArticle?: (art: Article) => void;
  onOpenSubject?: (code: string) => void;
  totalResourcesCount: number;
  totalArticlesCount: number;
  lang: 'bn' | 'en';
  resources?: PdfResource[];
  articles?: Article[];
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  searchQuery,
  setSearchQuery,
  onExploreClick,
  onNavigateTab,
  onOpenArticle,
  onOpenSubject,
  lang,
  resources = [],
  articles = []
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Full-text article results (MiniSearch slugs, relevance order), or
  // null while the index has not run for this query yet. The index is
  // built lazily on the first real search — never on homepage load — and
  // while it loads (or if it fails) the suggestions below fall back to
  // the old title/summary/tag substring match, so search never regresses.
  const [miniSlugs, setMiniSlugs] = useState<string[] | null>(null);
  // True while a MiniSearch lookup for the current query is still
  // running. On the very first search this covers the one-time index
  // build (~3s); later lookups resolve in milliseconds. The dropdown
  // shows "খুঁজছি…" instead of "no results" during this window, so a
  // body-only word never flashes a false empty state.
  const [isMiniSearching, setIsMiniSearching] = useState(false);
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setMiniSlugs(null);
      setIsMiniSearching(false);
      return;
    }
    let cancelled = false;
    setIsMiniSearching(true);
    searchArticleSlugs(q).then((slugs) => {
      if (!cancelled) {
        setMiniSlugs(slugs);
        setIsMiniSearching(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [searchQuery]);

  // Live hero stats — real counts from the loaded data, never hardcoded:
  // 12 subjects (fixed catalogue), published articles, downloadable PDFs.
  const realPdfCount = useMemo(
    () => resources.filter((r) => hasRealPdfFile(r.pdfFileUrl)).length,
    [resources]
  );

  // Popular chips (demo): tapping one fills the search box and runs the
  // search — it does not jump away to the library.
  const quickSearches = [
    { label: 'মুদারাবা', query: 'মুদারাবা' },
    { label: 'সুকুক', query: 'সুকুক' },
    { label: 'তাকাফুল', query: 'তাকাফুল' },
    { label: lang === 'bn' ? 'কোড ১০৬' : 'Code 106', query: '106' },
    { label: 'রিবা', query: 'রিবা' },
  ];

  // Search Autocomplete Suggestions logic.
  // The query is normalized (Bengali digits -> Latin digits, lowercase)
  // so a code number such as 104 matches in either digit system.
  // Order: subject hubs first (a code or subject name opens its hub),
  // then the topic index (a topic name opens the subject hub that covers
  // it), then homepage sections, then the existing topic shortcuts,
  // articles and PDF resources.
  const autocompleteSuggestions = useMemo((): Suggestion[] => {
    const q = normalizeSearchText(searchQuery.trim());
    if (!q || q.length < 1) return [];

    const suggestions: Suggestion[] = [];

    // Subject hubs: code (Latin or Bengali digits) or subject name.
    SUBJECTS.forEach((s) => {
      if (
        q.includes(s.code) ||
        searchTextMatches(s.nameBn, q) ||
        searchTextMatches(s.nameEn, q)
      ) {
        suggestions.push({
          title: lang === 'bn' ? `কোড ${s.code} — ${s.nameBn}` : `Code ${s.code} — ${s.nameEn}`,
          type: 'subject',
          queryToSet: s.code,
          badge: lang === 'bn' ? 'সাবজেক্ট' : 'Subject',
          subjectCode: s.code,
        });
      }
    });

    // Topic index: a topic name opens the subject hub that covers it.
    TOPIC_TO_SUBJECT.forEach((t) => {
      if (searchTextMatches(t.topicBn, q) || searchTextMatches(t.topicEn, q)) {
        if (!suggestions.some((s) => s.subjectCode === t.code)) {
          suggestions.push({
            title: lang === 'bn' ? t.topicBn : t.topicEn,
            type: 'topic',
            queryToSet: lang === 'bn' ? t.topicBn : t.topicEn,
            badge: lang === 'bn' ? 'টপিক' : 'Topic',
            subjectCode: t.code,
          });
        }
      }
    });

    // Homepage sections.
    if (searchTextMatches('ইসলামী অর্থনীতি', q) || searchTextMatches('Islamic Economics', q)) {
      suggestions.push({
        title: lang === 'bn' ? 'ইসলামী অর্থনীতি' : 'Islamic Economics',
        type: 'section',
        queryToSet: 'ইসলামী অর্থনীতি',
        badge: lang === 'bn' ? 'অংশ' : 'Section',
        targetId: 'islamic-economics',
      });
    }
    if (searchTextMatches('ইসলামী লেখা', q) || searchTextMatches('Islamic Writings', q)) {
      suggestions.push({
        title: lang === 'bn' ? 'ইসলামী লেখা' : 'Islamic Writings',
        type: 'section',
        queryToSet: 'ইসলামী লেখা',
        badge: lang === 'bn' ? 'অংশ' : 'Section',
        targetId: 'islamic-writings',
      });
    }

    // Check predefined popular topics
    const topics = [
      { nameBn: 'মুদারাবা ও মুশারাকা নীতিমালা', nameEn: 'Mudaraba & Musharaka Principles', query: 'Mudaraba' },
      { nameBn: 'ব্যাংক কোম্পানি আইন ১৯৯১', nameEn: 'Bank Company Act 1991', query: 'Bank Company Act' },
      { nameBn: 'এএওআইএফআই (AAOIFI) অ্যাকাউন্টিং স্ট্যান্ডার্ড', nameEn: 'AAOIFI Accounting Standards', query: 'AAOIFI' },
      { nameBn: 'রিবা ও ইসলামিক ব্যাংকিং মুনাফা পার্থক্য', nameEn: 'Riba vs Islamic Profit', query: 'Riba' },
      { nameBn: 'ডিআইবি পার্ট-১ বিগত প্রশ্ন', nameEn: 'DIB Part-1 Past Questions', query: 'DIB-1' },
      { nameBn: 'ডিআইবি পার্ট-২ বিগত প্রশ্ন', nameEn: 'DIB Part-2 Past Questions', query: 'DIB-2' },
      { nameBn: '২০২৪ মে সেশন প্রশ্ন ও সমাধান', nameEn: '2024 May Session Solutions', query: '2024' },
      { nameBn: '২০২৩ নভেম্বর সেশন প্রশ্ন ও সমাধান', nameEn: '2023 November Session Solutions', query: '2023' },
    ];

    topics.forEach(t => {
      if (searchTextMatches(t.nameBn, q) || searchTextMatches(t.nameEn, q) || searchTextMatches(t.query, q)) {
        suggestions.push({
          title: lang === 'bn' ? t.nameBn : t.nameEn,
          type: 'topic',
          queryToSet: t.query,
          badge: lang === 'bn' ? 'টপিক' : 'Topic'
        });
      }
    });

    // Check actual articles. MiniSearch full-text results first (whole
    // body text, title-boosted, relevance order); while the index has
    // not run for this query yet, the old title/summary/tag/keyword
    // substring match. Either way, a result only surfaces if the article
    // is in the visitor-visible list, so drafts can never appear.
    const pushArticleSuggestion = (art: Article) => {
      const title = lang === 'bn' ? (art.titleBn || art.title) : (art.title || art.titleBn);
      if (!suggestions.some(s => s.title === title)) {
        suggestions.push({
          title,
          type: 'article',
          queryToSet: title,
          badge: lang === 'bn' ? 'আর্টিকেল' : 'Article',
          article: art
        });
      }
    };
    if (miniSlugs !== null) {
      miniSlugs.forEach((slug) => {
        const art = articles.find((a) => a.slug === slug);
        if (art) pushArticleSuggestion(art);
      });
    } else {
      articles.forEach(art => {
        const titleMatch = searchTextMatches(art.title, q) || searchTextMatches(art.titleBn, q);
        const summaryMatch = searchTextMatches(art.summary, q) || searchTextMatches(art.summaryBn, q);
        const tagMatch = (art.tags || []).some(t => searchTextMatches(t, q));
        const keywordMatch = (art.keywords || []).some(k => searchTextMatches(k, q));
        if (titleMatch || summaryMatch || tagMatch || keywordMatch) {
          pushArticleSuggestion(art);
        }
      });
    }

    // Check actual PDF resources
    resources.forEach(res => {
      const titleMatch = searchTextMatches(res.title, q) || searchTextMatches(res.titleBn, q);
      const subjectMatch = searchTextMatches(res.subject, q) || searchTextMatches(res.subjectBn, q);
      if (titleMatch || subjectMatch) {
        if (!suggestions.some(s => s.title === (lang === 'bn' ? res.titleBn : res.title))) {
          suggestions.push({
            title: lang === 'bn' ? res.titleBn : res.title,
            type: 'paper',
            queryToSet: res.titleBn.substring(0, 30),
            badge: res.course
          });
        }
      }
    });

    return suggestions.slice(0, 8);
  }, [searchQuery, lang, resources, articles, miniSlugs]);

  // Click outside listener for autocomplete dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = (item: Suggestion) => {
    // A subject/topic suggestion opens its subject hub; a section
    // suggestion scrolls to that homepage section; an article suggestion
    // opens the article directly; anything else sets the query and opens
    // the PDF library as before.
    setIsFocused(false);
    if (item.subjectCode && onOpenSubject) {
      onOpenSubject(item.subjectCode);
      return;
    }
    if (item.targetId) {
      document.getElementById(item.targetId)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (item.article && onOpenArticle) {
      onOpenArticle(item.article);
      return;
    }
    setSearchQuery(item.queryToSet);
    onExploreClick();
  };

  // Enter / "অনুসন্ধান" button: open the first suggestion (a subject hub
  // for "১০৪"/"104" or "মুদারাবা", an article for an exact article match);
  // with no suggestion, open the PDF library with the query applied.
  const handleSearchSubmit = () => {
    setIsFocused(false);
    if (autocompleteSuggestions.length > 0) {
      handleSelectSuggestion(autocompleteSuggestions[0]);
      return;
    }
    onExploreClick();
  };

  return (
    <div className="relative bg-[#14532D] text-stone-100 overflow-hidden">
      {/* Background with measured deep emerald and subtle gold gradient */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0b331b] via-[#14532D] to-[#047857]/90" />
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          
          {/* Main Hero Copy and Search Bar */}
          <div className="lg:col-span-7">
            {/* Subtle gold-accented kicker */}
            <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-[#D4AF37] uppercase mb-2 px-2.5 py-0.5 rounded-full bg-black/25 border border-[#D4AF37]/30 backdrop-blur-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-pulse motion-reduce:animate-none"></span>
              <span>{lang === 'bn' ? 'বাংলাদেশের ব্যাংকার ও শিক্ষার্থীদের জন্য উন্মুক্ত পাঠাগার' : 'Open Educational Repository for Bangladesh'}</span>
            </div>

            {/* Title */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white mb-2 leading-snug">
              {lang === 'bn' ? (
                <>
                  পরীক্ষার প্রস্তুতি শুরু হোক <span className="text-[#D4AF37]">নিজের সাবজেক্ট</span> থেকে
                </>
              ) : (
                <>
                  Start your exam prep from <span className="text-[#D4AF37]">your own subject</span>
                </>
              )}
            </h1>

            {/* Short Description */}
            <p className="text-xs sm:text-sm text-stone-200/90 font-normal mb-4 leading-relaxed font-bengali">
              {lang === 'bn'
                ? 'DIB Part 1 ও Part 2-এর সব সাবজেক্টের মডেল উত্তর, নোট, বিগত বছরের প্রশ্ন আর PDF — এক জায়গায়, সাজানোভাবে। নিচে সাবজেক্টে ক্লিক করুন, অথবা টপিক লিখে খুঁজুন।'
                : 'Model answers, notes, past questions and PDFs for every DIB Part 1 & Part 2 subject — in one place, neatly arranged. Pick a subject below, or search for a topic.'}
            </p>

            {/* Compact Search Box with Autocomplete */}
            <div ref={containerRef} className="relative max-w-2xl">
              <div className="bg-white p-1 sm:p-1.5 rounded-xl shadow-xl border-2 border-[#D4AF37]/50 focus-within:border-[#D4AF37] transition-all">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-stone-400 ml-2.5 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchQuery}
                    aria-label={lang === 'bn' ? 'খুঁজুন — মুদারাবা, সুকুক, ১০৬…' : 'Search — Mudaraba, Sukuk, 106…'}
                    onFocus={() => setIsFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setIsFocused(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleSearchSubmit();
                      }
                    }}
                    placeholder={lang === 'bn' ? 'খুঁজুন — মুদারাবা, সুকুক, ১০৬…' : 'Search — Mudaraba, Sukuk, 106…'}
                    className="w-full pl-2.5 pr-2 py-2 sm:py-2.5 text-xs sm:text-base text-stone-900 placeholder:text-stone-400 focus:outline-none font-bengali"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="p-1 text-stone-400 hover:text-stone-700 mr-1"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      handleSearchSubmit();
                    }}
                    className="shrink-0 px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#047857] hover:bg-[#065f46] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'অনুসন্ধান' : 'Search'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Real-time Autocomplete Dropdown */}
              {isFocused && (
                autocompleteSuggestions.length > 0 ? (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-stone-200 overflow-hidden z-50 text-stone-900 animate-in fade-in-50 duration-150 motion-reduce:animate-none">
                    <div className="px-4 py-2 bg-[#F8FAF5] border-b border-stone-200 text-[11px] font-bold text-stone-500 uppercase tracking-wider flex items-center justify-between">
                      <span>{lang === 'bn' ? 'পরামর্শ ও তাৎক্ষণিক ফলাফল' : 'Suggestions'}</span>
                      <span className="text-[10px] text-stone-400 font-normal">{lang === 'bn' ? 'ক্লিক করে ফিল্টার করুন' : 'Click to filter'}</span>
                    </div>
                    <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
                      {autocompleteSuggestions.map((item, idx) => (
                        <div
                          key={idx}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSuggestion(item);
                          }}
                          className="px-4 py-2.5 hover:bg-emerald-50 cursor-pointer transition-colors flex items-center justify-between gap-3 text-left group"
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            {item.type === 'article' || item.type === 'paper' ? (
                              <FileText className="w-4 h-4 text-stone-400 shrink-0" />
                            ) : (
                              <GraduationCap className="w-4 h-4 text-[#047857] shrink-0" />
                            )}
                            <span className="text-xs sm:text-sm font-medium text-stone-800 group-hover:text-[#047857] truncate font-bengali">
                              {item.title}
                            </span>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 group-hover:bg-emerald-100 text-stone-600 group-hover:text-[#047857]">
                            {item.badge}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (searchQuery.trim().length > 0 ? (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-stone-200 p-4 z-50 text-stone-700 text-center text-xs sm:text-sm font-bengali animate-in fade-in-50 duration-150 motion-reduce:animate-none">
                    <div className="text-stone-800 font-medium">
                      {isMiniSearching
                        ? (lang === 'bn' ? 'খুঁজছি…' : 'Searching…')
                        : (lang === 'bn' ? 'কোনো ফলাফল পাওয়া যায়নি' : 'No matching results found')}
                    </div>
                    <div className="text-[11px] sm:text-xs text-stone-400 mt-1">
                      {isMiniSearching
                        ? (lang === 'bn' ? 'লেখার ভেতরেও খুঁজছি, একটু অপেক্ষা করুন' : 'Searching inside articles too, one moment')
                        : (lang === 'bn' ? 'অন্য কোনো বিষয় বা বছর লিখে চেষ্টা করুন (যেমন: মুদারাবা, ২০২৪, পার্ট-১)' : 'Try searching with another keyword or session')}
                    </div>
                  </div>
                ) : null)
              )}
            </div>

            {/* Quick Filter Tags — fill the search box and run the search */}
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs scrollbar-none">
              <span className="text-stone-300 font-medium shrink-0 text-[11px]">
                {lang === 'bn' ? 'জনপ্রিয়:' : 'Popular:'}
              </span>
              {quickSearches.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSearchQuery(item.query);
                    setIsFocused(true);
                    inputRef.current?.focus();
                  }}
                  className="shrink-0 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-stone-100 text-[11px] sm:text-xs transition-colors hover:border-[#D4AF37]/60 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Live stats — real counts, never hardcoded */}
            <p className="mt-2 text-[11px] sm:text-xs text-stone-300 font-bengali">
              {lang === 'bn'
                ? `${toBengaliNumerals(12)} সাবজেক্ট · ${toBengaliNumerals(articles.length)}+ আর্টিকেল ও বই · ${toBengaliNumerals(realPdfCount)}+ ফ্রি PDF · ১০০% ফ্রি`
                : `12 subjects · ${articles.length}+ articles & books · ${realPdfCount}+ free PDFs · 100% free`}
            </p>

            {/* Guest-writing CTA — gold button under the search tags */}
            <div className="mt-3">
              <button
                onClick={() => onNavigateTab?.('submit-article')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#c9a227] text-[#14532D] text-xs sm:text-sm font-bold shadow-lg transition-colors cursor-pointer"
              >
                <PenLine className="w-4 h-4" />
                <span>{lang === 'bn' ? 'আপনিও লিখুন — লেখা পাঠান' : 'Write for Us — Submit Your Article'}</span>
              </button>
            </div>

          </div>

          {/* Right Hero Visual */}
          <div className="hidden lg:block lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border-2 border-[#D4AF37]/40 shadow-2xl bg-emerald-950/40">
              <picture>
                {/* Perf: this visual is hidden below the lg breakpoint, so the
                    source only applies at lg+ — on mobile nothing is
                    downloaded (the preload scanner would otherwise fetch the
                    194 kB image even though it is never shown). The img src
                    is a 1x1 placeholder used only if no source matches. */}
                <source media="(min-width: 1024px)" srcSet="/images/hero_islamic_library_1793322325013.webp" type="image/webp" />
                <img
                  src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                  alt={lang === 'bn' ? 'ইসলামিক ব্যাংকিং ডিপ্লোমা ও গবেষণা পাঠাগার' : 'Diploma in Islamic Banking Academic Reference Library'}
                  width={1200}
                  height={600}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-auto object-cover aspect-16/10 transition-transform duration-500 hover:scale-102"
                />
              </picture>
              <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-3 left-3 right-3 text-white font-bengali">
                <div className="text-[#D4AF37] font-bold text-xs flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                  <span>{lang === 'bn' ? 'ডিআইবি ও ইসলামিক ফাইন্যান্স প্রামাণ্য পাঠাগার' : 'DIB & Islamic Finance Reference Library'}</span>
                </div>
                <div className="text-[11px] text-stone-300 mt-0.5">
                  {lang === 'bn' ? 'আইবিবি অনুমোদিত সিলেবাস ও বিগত প্রশ্নাবলি সংবলিত উন্মুক্ত আর্কাইভ' : 'Verified Open Digital Archive for Banking Scholars'}
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
