import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, X, GraduationCap, ArrowRight, FileText, PenLine } from 'lucide-react';
import { PdfResource, Article, ActiveTab } from '../types';
import { normalizeSearchText, searchTextMatches } from '../utils/searchNormalize';
import { SUBJECTS, TOPIC_TO_SUBJECT } from '../data/subjects';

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
  // Keyboard navigation over the suggestion list: index of the active
  // (highlighted) suggestion, -1 = none. ArrowDown/ArrowUp move it,
  // Enter picks it, Escape closes the dropdown.
  const [activeIndex, setActiveIndex] = useState(-1);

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
    // Dynamic import: MiniSearch + the search module stay out of the
    // initial bundle until the visitor actually searches.
    import('../utils/articleSearch')
      .then((m) => m.searchArticleSlugs(q))
      .then((slugs) => {
        if (!cancelled) {
          setMiniSlugs(slugs);
          setIsMiniSearching(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsMiniSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery]);

  // Popular chips (demo): tapping one fills the search box and runs the
  // search — it does not jump away to the library.
  const quickSearches = [
    { label: 'মুদারাবা', query: 'মুদারাবা' },
    { label: 'সুকুক', query: 'সুকুক' },
    { label: 'তাকাফুল', query: 'তাকাফুল' },
    { label: lang === 'bn' ? 'কোড ১০৬' : 'Code 106', query: '106' },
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

  // Reset the keyboard highlight whenever the suggestion list changes.
  useEffect(() => {
    setActiveIndex(-1);
  }, [searchQuery]);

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
    setActiveIndex(-1);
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

  // Enter / "অনুসন্ধান" button. An exact article-title match wins over a
  // subject hub (typing "মুদারাবা" should open the Mudaraba article, not
  // the 106 hub) — except for a bare code ("১০৪"/"104"), where the hub
  // stays first. With a keyboard highlight active, Enter picks it.
  // With no suggestion, open the PDF library with the query applied.
  const handleSearchSubmit = () => {
    setIsFocused(false);
    if (activeIndex >= 0 && autocompleteSuggestions[activeIndex]) {
      handleSelectSuggestion(autocompleteSuggestions[activeIndex]);
      return;
    }
    const q = normalizeSearchText(searchQuery.trim());
    const isBareCode = /^\d{3}$/.test(q);
    if (!isBareCode && q.length >= 2) {
      const exactArticle = autocompleteSuggestions.find(
        (s) => s.type === 'article' && s.article && normalizeSearchText(s.title) === q
      );
      if (exactArticle) {
        handleSelectSuggestion(exactArticle);
        return;
      }
      // A topic word whose article title merely contains the query still
      // beats the hub: the reader typed the article's name, not the code.
      const articleHit = autocompleteSuggestions.find((s) => s.type === 'article');
      const hubHit = autocompleteSuggestions.find((s) => s.type === 'subject' || s.type === 'topic');
      if (articleHit && hubHit && autocompleteSuggestions.indexOf(articleHit) > autocompleteSuggestions.indexOf(hubHit)) {
        handleSelectSuggestion(articleHit);
        return;
      }
    }
    if (autocompleteSuggestions.length > 0) {
      handleSelectSuggestion(autocompleteSuggestions[0]);
      return;
    }
    onExploreClick();
  };

  return (
    <div className="relative bg-[#FDFBF6] text-stone-900 overflow-hidden">

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          
          {/* Main Hero Copy and Search Bar */}
          <div className="lg:col-span-7">
            {/* Title — short, one colour, no gold highlight */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#123B22] mb-4 leading-snug">
              {lang === 'bn' ? 'DIB প্রস্তুতি, এক জায়গায়' : 'DIB exam prep, all in one place'}
            </h1>

            {/* Compact Search Box with Autocomplete */}
            <div ref={containerRef} className="relative max-w-2xl">
              <div className="bg-white p-1 sm:p-1.5 rounded-full shadow-sm border border-stone-200 focus-within:border-[#166534] transition-all">
                <div className="relative flex min-w-0 items-center">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-stone-400 ml-2.5 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchQuery}
                    role="combobox"
                    aria-expanded={isFocused && autocompleteSuggestions.length > 0}
                    aria-controls="hero-search-listbox"
                    aria-activedescendant={activeIndex >= 0 ? `hero-suggestion-${activeIndex}` : undefined}
                    aria-label={lang === 'bn' ? 'খুঁজুন — মুদারাবা, সুকুক, ১০৬…' : 'Search — Mudaraba, Sukuk, 106…'}
                    onFocus={() => setIsFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setIsFocused(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleSearchSubmit();
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (autocompleteSuggestions.length > 0) {
                          setIsFocused(true);
                          setActiveIndex((prev) => (prev + 1) % autocompleteSuggestions.length);
                        }
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (autocompleteSuggestions.length > 0) {
                          setIsFocused(true);
                          setActiveIndex((prev) => (prev <= 0 ? autocompleteSuggestions.length - 1 : prev - 1));
                        }
                      } else if (e.key === 'Escape') {
                        setIsFocused(false);
                        setActiveIndex(-1);
                      }
                    }}
                    placeholder={lang === 'bn' ? 'খুঁজুন — মুদারাবা, সুকুক, ১০৬…' : 'Search — Mudaraba, Sukuk, 106…'}
                    className="min-w-0 flex-1 pl-2.5 pr-2 py-2 sm:py-2.5 text-xs sm:text-base text-stone-900 placeholder:text-stone-400 font-bengali"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="p-2.5 text-stone-400 hover:text-stone-700 mr-1 shrink-0"
                      aria-label={lang === 'bn' ? 'অনুসন্ধান মুছুন' : 'Clear search'}
                      title={lang === 'bn' ? 'অনুসন্ধান মুছুন' : 'Clear search'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      handleSearchSubmit();
                    }}
                    className="shrink-0 px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold rounded-full transition-colors flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'খুঁজুন' : 'Search'}</span>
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
                      <span className="text-[10px] text-stone-500 font-normal">{lang === 'bn' ? 'ক্লিক করে খুলুন' : 'Click to open'}</span>
                    </div>
                    <div id="hero-search-listbox" role="listbox" aria-label={lang === 'bn' ? 'অনুসন্ধানের পরামর্শ' : 'Search suggestions'} className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
                      {autocompleteSuggestions.map((item, idx) => (
                        <div
                          key={idx}
                          id={`hero-suggestion-${idx}`}
                          role="option"
                          aria-selected={idx === activeIndex}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSuggestion(item);
                          }}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={`px-4 py-2.5 hover:bg-emerald-50 cursor-pointer transition-colors flex items-center justify-between gap-3 text-left group ${idx === activeIndex ? 'bg-emerald-50' : ''}`}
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
                    <div className="text-[11px] sm:text-xs text-stone-500 mt-1">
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
              {quickSearches.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSearchQuery(item.query);
                    setIsFocused(true);
                    inputRef.current?.focus();
                  }}
                  className="shrink-0 px-2.5 py-2 rounded-full bg-[#EFF5EF] hover:bg-[#E2EEE2] border border-[#DCE7DC] text-[#2F5238] text-[11px] sm:text-xs transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Guest-writing CTA — gold button under the search tags */}
            <div className="mt-3">
              <button
                onClick={() => onNavigateTab?.('submit-article')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-transparent border border-[#166534] text-[#166534] hover:bg-[#166534]/5 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                <PenLine className="w-4 h-4" />
                <span>{lang === 'bn' ? 'আপনিও লিখুন — লেখা পাঠান' : 'Write for Us — Submit Your Article'}</span>
              </button>
            </div>

          </div>

          {/* Right Hero Visual */}
          <div className="hidden lg:block lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-stone-200 shadow-xl bg-emerald-950/40">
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
                <div className="text-white font-bold text-xs flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  <span>{lang === 'bn' ? 'ডিআইবি ও ইসলামিক ফাইন্যান্স প্রামাণ্য পাঠাগার' : 'DIB & Islamic Finance Reference Library'}</span>
                </div>
                <div className="text-[11px] text-stone-300 mt-0.5">
                  {lang === 'bn' ? 'আইবিবি সিলেবাস অনুযায়ী সাজানো উন্মুক্ত আর্কাইভ' : 'Open digital archive organised by the IBB syllabus'}
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
