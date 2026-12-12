import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  BookOpen, 
  Menu, 
  X, 
  Bookmark,
  Clock,
  Lock,
  EyeOff,
  GraduationCap,
  Briefcase,
  Newspaper,
  HelpCircle,
  Info,
  Mail,
  PenLine,
  Sparkles,
  BookMarked,
  ChevronRight,
  ChevronDown,
  Calculator,
  HandHeart,
  Baby,
  Landmark,
  ClipboardList
} from 'lucide-react';
import { ActiveTab, Article } from '../types';
import { toBengaliNumerals } from '../utils/dateUtils';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onNavigateUrl?: (url: string) => void;
  lang: 'bn' | 'en';
  setLang: (lang: 'bn' | 'en') => void;
  openAdminModal: () => void;
  openBlueprintModal?: () => void;
  bookmarkedCount: number;
  openBookmarks: () => void;
  siteName: string;
  siteNameBn: string;
  isAdminVisible?: boolean;
  onHideAdmin?: () => void;
  theme: 'light' | 'sepia' | 'dark';
  onThemeChange: (theme: 'light' | 'sepia' | 'dark') => void;
  fontSize: 'sm' | 'base' | 'lg' | 'xl';
  onFontSizeChange: (size: 'sm' | 'base' | 'lg' | 'xl') => void;
  articles?: Article[];
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onNavigateUrl,
  lang,
  setLang,
  openAdminModal,
  bookmarkedCount,
  siteName,
  siteNameBn,
  isAdminVisible,
  onHideAdmin,
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  articles = []
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<'dib-exam' | 'articles' | null>(null);

  // Which DIB part's article list is expanded in the menu (mobile drawer + desktop dropdown share it).
  const [expandedDibPart, setExpandedDibPart] = useState<'dib-part-1' | 'dib-part-2' | null>(null);

  // Part 1 / Part 2 articles for the menu submenu — data-driven from Supabase, newest first.
  // No URLs change: every item links to the article's existing /diploma/<slug> page.
  // Menu rule (owner, 28 Nov 2026): Part 1 lists only the posts that carry a subject
  // PDF (the model-answer books). Older posts have no menuCategory flag, so match
  // them by display category as well.
  const dibPartArticles = useMemo(() => {
    const byDateDesc = (a: Article, b: Article) =>
      (b.publishedDate || b.publishedAt || '').localeCompare(a.publishedDate || a.publishedAt || '');
    const isDibPart = (a: Article, key: 'dib-part-1' | 'dib-part-2') =>
      a.menuCategory === key ||
      a.category === (key === 'dib-part-1' ? 'Diploma in Islamic Banking (Part 1)' : 'Diploma in Islamic Banking (Part 2)');
    const hasPdf = (a: Article) => Boolean(a.pdfUrl || a.pdf_url || a.pdfId);
    return {
      'dib-part-1': articles.filter(a => isDibPart(a, 'dib-part-1') && hasPdf(a)).sort(byDateDesc),
      'dib-part-2': articles.filter(a => a.menuCategory === 'dib-part-2').sort(byDateDesc),
    };
  }, [articles]);

  const toggleDibPart = (key: 'dib-part-1' | 'dib-part-2') =>
    setExpandedDibPart(prev => (prev === key ? null : key));

  // Nested article list for one DIB part (mobile drawer + desktop dropdown).
  const renderDibPartArticles = (key: 'dib-part-1' | 'dib-part-2') => {
    // Part 2 content is not ready yet — show "coming soon" instead of posts.
    if (key === 'dib-part-2') {
      return (
        <div className="mt-1 rounded-lg bg-white/80 border border-emerald-100/80 px-3 py-2.5 text-[11px] text-stone-500 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}</span>
        </div>
      );
    }
    const list = dibPartArticles[key];
    if (list.length === 0) return null;
    return (
      <div className="mt-1 rounded-lg bg-white/80 border border-emerald-100/80 overflow-hidden">
        <div className="max-h-72 overflow-y-auto py-1">
          {list.map(a => (
            <button
              key={a.id}
              onClick={() => { handleNavigate(`/diploma/${a.slug}`); setMobileMenuOpen(false); }}
              className="w-full text-left px-3 py-1.5 text-[11px] leading-snug text-stone-600 hover:text-[#14532D] hover:bg-emerald-50 transition-colors flex items-start gap-1.5 cursor-pointer"
            >
              <span className="mt-1.5 w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
              <span className="line-clamp-2">{lang === 'bn' ? (a.titleBn || a.title) : a.title}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => { handleNavigate(`/articles?menu=${key}`, 'articles'); setMobileMenuOpen(false); }}
          className="w-full text-left px-3 py-2 text-[11px] font-bold text-[#14532D] hover:bg-emerald-100/70 transition-colors flex items-center justify-between border-t border-emerald-100 cursor-pointer"
        >
          <span>{lang === 'bn' ? 'সব পার্ট ১ পোস্ট দেখুন' : 'View all Part 1 posts'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Tracks whether the currently open dropdown was opened by hovering.
  // ROOT CAUSE of the "two clicks to open" bug: hovering the button fires
  // onMouseEnter and opens the menu BEFORE the click, so the click's
  // toggle sees it as already open and closes it — the first click looks
  // ignored and only the second click opens the menu. A click that
  // follows a hover-open therefore *confirms* the menu instead of closing
  // it; the next click on the button closes it normally.
  const openedByHoverRef = useRef(false);

  const handleDropdownMouseEnter = (key: 'dib-exam' | 'articles') => {
    openedByHoverRef.current = true;
    setActiveDropdown(key);
  };

  const handleDropdownMouseLeave = () => {
    openedByHoverRef.current = false;
    setActiveDropdown(null);
  };

  const handleDropdownToggle = (key: 'dib-exam' | 'articles') => {
    if (activeDropdown === key && openedByHoverRef.current) {
      // Click right after a hover-open: keep the menu open (confirm it).
      openedByHoverRef.current = false;
      return;
    }
    openedByHoverRef.current = false;
    setActiveDropdown(activeDropdown === key ? null : key);
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavigate = (path: string, tab?: ActiveTab) => {
    setActiveDropdown(null);
    if (onNavigateUrl) {
      onNavigateUrl(path);
    } else if (tab) {
      setActiveTab(tab);
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  // Close mobile drawer on Escape key for accessibility
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Return focus to the menu button when the drawer closes (Escape or a
  // link tap) so keyboard users don't lose their place on the page.
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasMenuOpenRef = useRef(false);
  useEffect(() => {
    if (wasMenuOpenRef.current && !mobileMenuOpen) {
      menuButtonRef.current?.focus();
    }
    wasMenuOpenRef.current = mobileMenuOpen;
  }, [mobileMenuOpen]);

  interface DrawerMenuItem {
    tab: ActiveTab;
    labelBn: string;
    labelEn: string;
    icon: React.ReactNode;
    descBn: string;
    isHighlight?: boolean;
    href?: string;
  }

  interface DrawerMenuGroup {
    titleBn: string;
    titleEn: string;
    items: DrawerMenuItem[];
  }

  // Navigation groups for drawer: Help & Information group kept
  const menuGroups: DrawerMenuGroup[] = [
    {
      titleBn: 'সাহায্য ও তথ্য',
      titleEn: 'Help & Information',
      items: [
        { 
          tab: 'zakat-calculator' as ActiveTab, 
          labelBn: 'যাকাত ক্যালকুলেটর', 
          labelEn: 'Zakat Calculator',
          icon: <Calculator className="w-4 h-4 text-emerald-700" />,
          descBn: 'নিসাব ও যাকাত হিসাবের ডিজিটাল ক্যালকুলেটর',
          href: '/zakat-calculator'
        },
        { 
          tab: 'bookmarks-view' as ActiveTab, 
          labelBn: 'সংরক্ষিত প্রশ্ন ও বই (Bookmarks)', 
          labelEn: 'Saved Questions (Bookmarks)',
          icon: <Bookmark className="w-4 h-4 text-amber-600" />,
          descBn: 'আপনার বুকমার্ক করা সকল প্রয়োজনীয় ডকুমেন্ট'
        },
        { 
          tab: 'faq' as ActiveTab, 
          labelBn: 'সচরাচর জিজ্ঞাসা (FAQ)', 
          labelEn: 'Frequently Asked Questions',
          icon: <HelpCircle className="w-4 h-4 text-blue-600" />,
          descBn: 'ডিআইবি রেজিস্ট্রেশন ও পরীক্ষা সংক্রান্ত প্রশ্ন'
        },
        { 
          tab: 'about' as ActiveTab, 
          labelBn: 'আমাদের সম্পর্কে', 
          labelEn: 'About Us',
          icon: <Info className="w-4 h-4 text-stone-600" />,
          descBn: 'ওয়েবসাইটের লক্ষ্য ও শিক্ষামূলক উদ্দেশ্য'
        },
        { 
          tab: 'contact' as ActiveTab, 
          labelBn: 'যোগাযোগ ও মতামত', 
          labelEn: 'Contact Us',
          icon: <Mail className="w-4 h-4 text-stone-600" />,
          descBn: 'কোনো প্রশ্ন বা নোটস পাঠানোর জন্য'
        },
        { 
          tab: 'submit-article' as ActiveTab, 
          labelBn: 'লেখা পাঠান', 
          labelEn: 'Write for Us',
          icon: <PenLine className="w-4 h-4 text-emerald-600" />,
          descBn: 'আপনার লেখা সাইটে প্রকাশ করুন'
        }
      ]
    }
  ];

  // Primary desktop bar links — kept to 5 so the bar fits at 1280px
  // (DES-1: 9 links overflowed, clipping FAQ / "লেখা পাঠান" / tools).
  // job-circulars, education-news and faq live in the drawer instead.
  // Quiz hidden 4 Dec 2026 (paused for now — restore the line below to bring it back).
  // NTRCA added 9 Dec 2026 (owner's order): links straight to the
  // NTRCA question-bank article via `href` (no 'ntrca' tab/route exists).
  // Exam portal added 10 Dec 2026 (owner's order) — it replaces the old
  // 'মডেল টেস্ট' primary link; /mock-test route itself stays alive.
  const primaryDesktopLinks: { tab: ActiveTab; labelBn: string; labelEn: string; isNew?: boolean; isGoldButton?: boolean; href?: string }[] = [
    { tab: 'home' as ActiveTab, labelBn: 'হোম', labelEn: 'Home' },
    { tab: 'previous-questions' as ActiveTab, labelBn: 'বিগত প্রশ্ন', labelEn: 'Past Papers' },
    // NTRCA question bank (school + college, 6th–18th) — direct article link.
    { tab: 'diploma' as ActiveTab, labelBn: 'এনটিআরসিএ', labelEn: 'NTRCA', href: '/diploma/ntrca-preli-question-bank' },
    { tab: 'exam' as ActiveTab, labelBn: 'পরীক্ষা', labelEn: 'Exam', isNew: true },
    { tab: 'medha' as ActiveTab, labelBn: 'মেধা সিরিজ', labelEn: 'Medha Series', isNew: true },
    { tab: 'zakat-calculator' as ActiveTab, labelBn: 'যাকাত ক্যালকুলেটর', labelEn: 'Zakat Calculator' },
    { tab: 'dua' as ActiveTab, labelBn: 'দোয়ার ভান্ডার', labelEn: 'Dua Library' },
    { tab: 'bisoy-ayat-hadis' as ActiveTab, labelBn: 'আয়াত-হাদীস', labelEn: 'Ayat & Hadith' },
    // Guest-writing CTA — gold button, always visible (no dropdown needed).
    { tab: 'submit-article' as ActiveTab, labelBn: 'লেখা পাঠান', labelEn: 'Write for Us', isGoldButton: true },
  ];

  // (Theme / font-size helpers removed 4 Dec 2026 with the navbar tool
  // buttons — the site stays on the default light theme, base font,
  // Bengali UI. Theme + font size state still lives in App.)

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-2xs">
      {/* Main Top Navigation Header */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-4">
        <div className="flex items-center justify-between gap-2 sm:gap-4 h-15 sm:h-16">
          
          {/* Left: Menu Button + Logo & Brand Wordmark Area */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Left Menu Button (Bringing menu bar to the left side as requested) */}
            <button
              ref={menuButtonRef}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 sm:p-2 text-stone-700 hover:text-[#14532D] rounded-lg border border-stone-200 hover:bg-emerald-50 transition-colors shrink-0 cursor-pointer"
              aria-label={lang === 'bn' ? (mobileMenuOpen ? 'মেনু বন্ধ করুন' : 'মেনু বার খুলুন') : (mobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu')}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              title={lang === 'bn' ? 'মেনু বার খুলুন' : 'Open Navigation Menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-[#14532D]" /> : <Menu className="w-5 h-5 text-[#14532D]" />}
            </button>

            {/* Logo & Brand Wordmark Area */}
            <button 
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2 sm:gap-3 text-left shrink-0 group focus:outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-[#047857] focus-visible:outline-offset-2"
            >
              {/* Brand mark: the site logo (open book + dome, deep green
                  and gold) — replaces the generic gradient box + icon. */}
              <img
                src="/logo.svg"
                alt={lang === 'bn' ? 'ইসলামী ব্যাংকিং ডিপ্লোমা — লোগো' : 'Islami Banking Diploma — logo'}
                className="w-8 h-8 sm:w-10 sm:h-10 shrink-0"
              />

              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-[#14532D] group-hover:text-[#047857] transition-colors whitespace-nowrap font-bengali">
                    {lang === 'bn' ? siteNameBn : siteName}
                  </span>
                </div>
                <span className="text-[10px] sm:text-[11px] text-stone-500 font-medium tracking-wide hidden sm:block font-bengali">
                  {lang === 'bn' ? 'ডিআইবি পরীক্ষা ও উন্মুক্ত জ্ঞান পাঠাগার' : 'Islamic Banking Diploma Academic Hub'}
                </span>
              </div>
            </button>
          </div>

          {/* Desktop Primary Nav */}
          <nav 
            ref={dropdownRef}
            className="hidden xl:flex items-center gap-1 xl:gap-2 text-xs xl:text-sm font-medium text-stone-600"
            aria-label="Main Navigation"
          >
            {/* 1. DIB Exam Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => handleDropdownMouseEnter('dib-exam')}
              onMouseLeave={handleDropdownMouseLeave}
            >
              <button
                type="button"
                onClick={() => handleDropdownToggle('dib-exam')}
                aria-expanded={activeDropdown === 'dib-exam'}
                className="py-1 px-1.5 rounded-lg hover:text-[#14532D] hover:bg-emerald-50/70 transition-colors flex items-center gap-1 font-bengali font-semibold text-stone-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{lang === 'bn' ? 'ডিআইবি পরীক্ষা' : 'DIB Exam'}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${activeDropdown === 'dib-exam' ? 'rotate-180' : ''}`} />
              </button>

              {activeDropdown === 'dib-exam' && (
                <div className="absolute left-0 top-full pt-1 z-50">
                  <div className="w-80 rounded-xl bg-white shadow-xl border border-stone-200 py-1.5 animate-in fade-in zoom-in-95 font-bengali motion-reduce:animate-none">
                  <div className="px-1.5">
                    <button
                      onClick={() => toggleDibPart('dib-part-1')}
                      aria-expanded={expandedDibPart === 'dib-part-1'}
                      className="w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-[#14532D] flex items-center justify-between text-stone-700 transition-colors cursor-pointer rounded-lg"
                    >
                      <div className="font-semibold">{lang === 'bn' ? 'ডিআইবি পার্ট ১ (DIB Part 1)' : 'DIB Part 1'}</div>
                      <span className="flex items-center gap-1">
                        {dibPartArticles['dib-part-1'].length > 0 && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                            {lang === 'bn' ? toBengaliNumerals(dibPartArticles['dib-part-1'].length) : dibPartArticles['dib-part-1'].length}
                          </span>
                        )}
                        <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${expandedDibPart === 'dib-part-1' ? 'rotate-180' : ''}`} />
                      </span>
                    </button>
                    {expandedDibPart === 'dib-part-1' && renderDibPartArticles('dib-part-1')}
                  </div>
                  <div className="px-1.5">
                    <button
                      onClick={() => toggleDibPart('dib-part-2')}
                      aria-expanded={expandedDibPart === 'dib-part-2'}
                      className="w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-[#14532D] flex items-center justify-between text-stone-700 transition-colors cursor-pointer rounded-lg"
                    >
                      <div className="font-semibold">{lang === 'bn' ? 'ডিআইবি পার্ট ২ (DIB Part 2)' : 'DIB Part 2'}</div>
                      <span className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                          {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${expandedDibPart === 'dib-part-2' ? 'rotate-180' : ''}`} />
                      </span>
                    </button>
                    {expandedDibPart === 'dib-part-2' && renderDibPartArticles('dib-part-2')}
                  </div>
                  </div>
                </div>
              )}
            </div>

            {/* 2. PDF Corner Direct Link */}
            <button
              onClick={() => handleNavigate('/pdf-library', 'pdf-library')}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 px-1.5 rounded-lg flex items-center gap-1.5 font-bengali cursor-pointer ${
                activeTab === 'pdf-library'
                  ? 'text-[#047857] font-bold bg-emerald-50/80 border-b-2 border-[#047857]'
                  : 'text-stone-700 hover:text-[#14532D] hover:bg-emerald-50/70 font-semibold'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5 text-teal-700" />
              <span>{lang === 'bn' ? 'পিডিএফ কর্নার' : 'PDF Corner'}</span>
            </button>

            {/* 3. Articles Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => handleDropdownMouseEnter('articles')}
              onMouseLeave={handleDropdownMouseLeave}
            >
              <button
                type="button"
                onClick={() => handleDropdownToggle('articles')}
                aria-expanded={activeDropdown === 'articles'}
                className="py-1 px-1.5 rounded-lg hover:text-[#14532D] hover:bg-emerald-50/70 transition-colors flex items-center gap-1 font-bengali font-semibold text-stone-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{lang === 'bn' ? 'আর্টিকেলসমূহ' : 'Articles'}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${activeDropdown === 'articles' ? 'rotate-180' : ''}`} />
              </button>

              {activeDropdown === 'articles' && (
                <div className="absolute left-0 top-full pt-1 z-50">
                  <div className="w-60 rounded-xl bg-white shadow-xl border border-stone-200 py-1.5 animate-in fade-in zoom-in-95 font-bengali motion-reduce:animate-none">
                  <button
                    onClick={() => handleNavigate('/articles?menu=islamic-economics', 'articles')}
                    className="w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-[#14532D] flex items-center justify-between text-stone-700 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold">{lang === 'bn' ? 'ইসলামিক অর্থনীতি' : 'Islamic Economics'}</div>
                      <div className="text-[10px] text-stone-400">/articles?menu=islamic-economics</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-stone-300" />
                  </button>
                  <button
                    onClick={() => handleNavigate('/articles?menu=islamic-essays', 'articles')}
                    className="w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-[#14532D] flex items-center justify-between text-stone-700 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold">{lang === 'bn' ? 'ইসলামিক প্রবন্ধ' : 'Islamic Essays'}</div>
                      <div className="text-[10px] text-stone-400">/articles?menu=islamic-essays</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-stone-300" />
                  </button>
                  <button
                    onClick={() => handleNavigate('/articles?menu=bfiu', 'articles')}
                    className="w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-[#14532D] flex items-center justify-between text-stone-700 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold">{lang === 'bn' ? 'বিএফআইইউ সার্কুলার' : 'BFIU Circulars'}</div>
                      <div className="text-[10px] text-stone-400">/articles?menu=bfiu</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-stone-300" />
                  </button>
                  <button
                    onClick={() => handleNavigate('/articles?menu=miscellaneous', 'articles')}
                    className="w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-[#14532D] flex items-center justify-between text-stone-700 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold">{lang === 'bn' ? 'বিবিধ' : 'Miscellaneous'}</div>
                      <div className="text-[10px] text-stone-400">/articles?menu=miscellaneous</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-stone-300" />
                  </button>
                  </div>
                </div>
              )}
            </div>

            {/* Subtle Divider between new structure and existing links */}
            <div className="h-4 w-px bg-stone-200 mx-0.5" aria-hidden="true" />

            {/* Existing Menu Links Kept Intact */}
            {primaryDesktopLinks.map((item) => (
              item.isGoldButton ? (
                <button
                  key={item.tab}
                  onClick={() => handleNavigate(item.href ?? `/${item.tab === 'home' ? '' : item.tab}`, item.tab)}
                  className="transition-colors whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full bg-[#D4AF37] hover:bg-[#c9a227] text-[#14532D] text-xs font-bold shadow-xs flex items-center gap-1.5 font-bengali cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </button>
              ) : (
              <button
                key={item.tab}
                onClick={() => handleNavigate(item.href ?? `/${item.tab === 'home' ? '' : item.tab}`, item.tab)}
                className={`transition-colors whitespace-nowrap shrink-0 py-1 flex items-center gap-1 font-bengali cursor-pointer ${
                  activeTab === item.tab
                    ? 'text-[#047857] font-bold border-b-2 border-[#047857]'
                    : 'hover:text-[#14532D]'
                }`}
              >
                <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                {item.isNew && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#D4AF37]/15 text-[#14532D] border border-[#D4AF37]/40">
                    {lang === 'bn' ? 'নতুন' : 'NEW'}
                  </span>
                )}
              </button>
              )
            ))}
          </nav>

          {/* Quick Reading Tools & Action Bar — the 4 tool buttons (font
              size, theme, bookmarks, language) were removed 4 Dec 2026:
              the navbar stays clean; bookmarks still live in the drawer,
              and the site stays on the default light theme / base font /
              Bengali UI. */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Admin Management Button */}
            {isAdminVisible && (
              <div className="flex items-center gap-1 bg-emerald-950/20 p-0.5 rounded-md border border-emerald-800/40">
                <button
                  onClick={() => {
                    if (onNavigateUrl) {
                      onNavigateUrl('/admin');
                    } else {
                      openAdminModal();
                    }
                  }}
                  title={lang === 'bn' ? 'অ্যাডমিন পোর্টাল (/admin)' : 'Admin Portal (/admin)'}
                  className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-white bg-[#14532D] rounded-md hover:bg-[#047857] transition-colors whitespace-nowrap shadow-xs cursor-pointer border border-[#D4AF37]/40"
                >
                  <Lock className="w-3 h-3 text-[#D4AF37]" />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'অ্যাডমিন' : 'Admin'}</span>
                </button>
                {onHideAdmin && (
                  <button
                    onClick={onHideAdmin}
                    title={lang === 'bn' ? 'অ্যাডমিন বাটন লুকান' : 'Hide admin button'}
                    className="p-1 text-stone-400 hover:text-stone-700 rounded transition-colors"
                  >
                    <EyeOff className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      </header>

      {/* Left Sidebar Navigation Drawer (Rendered via Portal to avoid header backdrop-blur clipping) */}
      {typeof document !== 'undefined' && mobileMenuOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex font-bengali">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs transition-opacity cursor-pointer"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Left-side Drawer Panel */}
          <div 
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'bn' ? 'প্রধান ন্যাভিগেশন মেনু' : 'Main Navigation'}
            className="relative w-80 max-w-[85vw] bg-white h-screen shadow-2xl flex flex-col z-[10000] animate-in slide-in-from-left duration-250 border-r border-stone-200 motion-reduce:animate-none"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#14532D] to-[#047857] text-white flex items-center justify-between border-b border-emerald-900 shadow-xs shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-800 text-[#D4AF37] border border-[#D4AF37]/30 flex items-center justify-center font-bold">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold leading-tight">{lang === 'bn' ? siteNameBn : siteName}</div>
                  <div className="text-[10px] text-emerald-200">{lang === 'bn' ? 'বাম পাশের প্রধান মেনু' : 'Portal Navigation'}</div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close Menu'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable menu links */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-white min-h-0">
              
              {/* 1. New Menu Structure Required */}
              <div className="space-y-1.5 pb-3 border-b border-stone-200">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 px-2 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                  <span>{lang === 'bn' ? 'প্রধান মেনু' : 'Primary Menu'}</span>
                </div>

                {/* Guest-writing CTA — gold button at the top of the drawer,
                    so writers find it without opening any dropdown group. */}
                <button
                  onClick={() => {
                    handleNavigate('/submit-article', 'submit-article');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#c9a227] text-[#14532D] transition-all flex items-center justify-between min-h-[42px] cursor-pointer shadow-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-[#14532D]/15 text-[#14532D]">
                      <PenLine className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'লেখা পাঠান' : 'Write for Us'}
                      </div>
                      <div className="text-[10px] text-[#14532D]/80">
                        {lang === 'bn' ? 'আপনার লেখা সাইটে প্রকাশ করুন' : 'Get your writing published here'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#14532D]" />
                </button>

                {/* DIB Exam Item with Nested Sub-items */}
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-2 space-y-1">
                  <div className="flex items-center justify-between px-2 py-1 text-xs font-bold text-[#14532D]">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-emerald-700" />
                      <span>{lang === 'bn' ? 'ডিআইবি পরীক্ষা (DIB Exam)' : 'DIB Exam'}</span>
                    </div>
                    <span className="text-[10px] text-emerald-700 font-semibold px-1.5 py-0.5 rounded bg-emerald-100">
                      ২টি পার্ট
                    </span>
                  </div>
                  <div className="pl-6 pr-1 space-y-1">
                    <div>
                      <button
                        onClick={() => toggleDibPart('dib-part-1')}
                        aria-expanded={expandedDibPart === 'dib-part-1'}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:text-[#14532D] hover:bg-emerald-100/70 transition-colors flex items-center justify-between cursor-pointer"
                      >
                        <span>{lang === 'bn' ? 'ডিআইবি পার্ট ১ (DIB Part 1)' : 'DIB Part 1'}</span>
                        <span className="flex items-center gap-1">
                          {dibPartArticles['dib-part-1'].length > 0 && (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                              {lang === 'bn' ? toBengaliNumerals(dibPartArticles['dib-part-1'].length) : dibPartArticles['dib-part-1'].length}
                            </span>
                          )}
                          <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${expandedDibPart === 'dib-part-1' ? 'rotate-180' : ''}`} />
                        </span>
                      </button>
                      {expandedDibPart === 'dib-part-1' && renderDibPartArticles('dib-part-1')}
                    </div>
                    <div>
                      <button
                        onClick={() => toggleDibPart('dib-part-2')}
                        aria-expanded={expandedDibPart === 'dib-part-2'}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:text-[#14532D] hover:bg-emerald-100/70 transition-colors flex items-center justify-between cursor-pointer"
                      >
                        <span>{lang === 'bn' ? 'ডিআইবি পার্ট ২ (DIB Part 2)' : 'DIB Part 2'}</span>
                        <span className="flex items-center gap-1">
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                            {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}
                          </span>
                          <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${expandedDibPart === 'dib-part-2' ? 'rotate-180' : ''}`} />
                        </span>
                      </button>
                      {expandedDibPart === 'dib-part-2' && renderDibPartArticles('dib-part-2')}
                    </div>
                  </div>
                </div>

                {/* PDF Corner Link */}
                <button
                  onClick={() => {
                    handleNavigate('/pdf-library', 'pdf-library');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-teal-50 text-teal-700">
                      <BookMarked className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'পিডিএফ কর্নার (PDF Corner)' : 'PDF Corner'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'উন্মুক্ত বই ও বিগত প্রশ্নপত্র পাঠাগার' : 'Open /pdf-library'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Dua Library Link (owner's order 8 Dec 2026 — the library
                    must be findable by everyone, so it sits in the primary
                    menu alongside PDF Corner) */}
                <button
                  onClick={() => {
                    handleNavigate('/dua', 'dua');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <HandHeart className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'দোয়ার ভান্ডার (Dua Library)' : 'Dua Library'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'প্রতিদিনের দোয়া — আরবি, উচ্চারণ ও অর্থসহ' : 'Open /dua'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Bisoy Ayat-Hadith Link (9 Dec 2026 — the topic-wise
                    ayat-hadith library sits in the primary menu alongside
                    the Dua Library) */}
                <button
                  onClick={() => {
                    handleNavigate('/bisoy-ayat-hadis', 'bisoy-ayat-hadis');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <BookMarked className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'বিষয়ভিত্তিক আয়াত-হাদীস' : 'Ayat & Hadith by Topic'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? '৫৩২টি বিষয়ে কুরআন ও হাদীস — আরবি ও অর্থসহ' : 'Open /bisoy-ayat-hadis'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Islamic Names Link (9 Dec 2026 — the names library sits
                    in the primary menu alongside the Dua Library) */}
                <button
                  onClick={() => {
                    handleNavigate('/islamic-names', 'islamic-names');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <Baby className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'ইসলামিক নাম' : 'Islamic Names'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'ছেলে ও মেয়েদের অর্থসহ যাচাই করা নাম' : 'Open /islamic-names'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Hajj & Umrah Guide Link (10 Dec 2026 — the guide sits
                    in the primary menu alongside the Dua Library) */}
                <button
                  onClick={() => {
                    handleNavigate('/hajj-umrah', 'hajj-umrah');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <Landmark className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'হজ্জ ও ওমরাহ গাইড' : 'Hajj & Umrah Guide'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'ধাপে ধাপে হজ্জের নিয়ম — ইহরাম থেকে বিদায়ী তাওয়াফ' : 'Open /hajj-umrah'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Exam Portal Link (10 Dec 2026 — MCQ exam portal with
                    timer, score review and account-free leaderboard) */}
                <button
                  onClick={() => {
                    handleNavigate('/exam', 'exam');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border-2 border-[#D4AF37]/50"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <ClipboardList className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug flex items-center gap-1.5">
                        {lang === 'bn' ? 'পরীক্ষা কেন্দ্র' : 'Exam Portal'}
                        <span className="text-[9px] font-bold text-white bg-emerald-700 px-1.5 py-0.5 rounded-full">নতুন</span>
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'MCQ মক টেস্ট — টাইমার, স্কোর ও মেধাতালিকা' : 'Open /exam'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Job Circulars Link */}
                <button
                  onClick={() => {
                    handleNavigate('/job-circulars', 'job-circulars');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'নিয়োগ বিজ্ঞপ্তি (Job Circulars)' : 'Job Circulars'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'সরকারি ও শিক্ষা খাতের চলমান নিয়োগ বিজ্ঞপ্তি' : 'Open /job-circulars'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Education News Link */}
                <button
                  onClick={() => {
                    handleNavigate('/education-news', 'education-news');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <Newspaper className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'শিক্ষা সংবাদ (Education News)' : 'Education News'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'এনটিআরসিএ ও শিক্ষা বিষয়ক যাচাই করা খবর' : 'Open /education-news'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* NTRCA Link (owner's order 9 Dec 2026 — question-bank
                    article: school + college, 6th–18th exams) */}
                <button
                  onClick={() => {
                    handleNavigate('/diploma/ntrca-preli-question-bank', 'diploma');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between min-h-[42px] cursor-pointer text-stone-800 hover:bg-stone-50 border border-stone-200/80"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-stone-900 leading-snug">
                        {lang === 'bn' ? 'এনটিআরসিএ (NTRCA)' : 'NTRCA'}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {lang === 'bn' ? 'প্রিলিমিনারি প্রশ্নব্যাংক — স্কুল ও কলেজ পর্যায়' : 'Open /diploma/ntrca-preli-question-bank'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {/* Articles Item with Nested Sub-items */}
                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-2 space-y-1">
                  <div className="flex items-center justify-between px-2 py-1 text-xs font-bold text-stone-900">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>{lang === 'bn' ? 'আর্টিকেলসমূহ (Articles)' : 'Articles'}</span>
                    </div>
                    <span className="text-[10px] text-amber-800 font-semibold px-1.5 py-0.5 rounded bg-amber-100">
                      ৪টি বিভাগ
                    </span>
                  </div>
                  <div className="pl-6 pr-1 space-y-1">
                    <button
                      onClick={() => {
                        handleNavigate('/articles?menu=islamic-economics', 'articles');
                        setMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:text-amber-900 hover:bg-amber-100/60 transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'ইসলামিক অর্থনীতি (Islamic Economics)' : 'Islamic Economics'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                    </button>
                    <button
                      onClick={() => {
                        handleNavigate('/articles?menu=islamic-essays', 'articles');
                        setMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:text-amber-900 hover:bg-amber-100/60 transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'ইসলামিক প্রবন্ধ (Islamic Essays)' : 'Islamic Essays'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                    </button>
                    <button
                      onClick={() => {
                        handleNavigate('/articles?menu=bfiu', 'articles');
                        setMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:text-amber-900 hover:bg-amber-100/60 transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'বিএফআইইউ সার্কুলার (BFIU Circulars)' : 'BFIU Circulars'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                    </button>
                    <button
                      onClick={() => {
                        handleNavigate('/articles?menu=miscellaneous', 'articles');
                        setMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:text-amber-900 hover:bg-amber-100/60 transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'বিবিধ (Miscellaneous)' : 'Miscellaneous'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. All Existing Menu Groups Kept Intact */}
              {menuGroups.map((group, groupIdx) => (
                <div key={groupIdx} className="space-y-1.5">
                  {/* Group Title with Gold Accent Indicator */}
                  <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 px-2 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                    <span className="text-stone-700">{lang === 'bn' ? group.titleBn : group.titleEn}</span>
                  </div>

                  {/* Group Items */}
                  <div className="grid grid-cols-1 gap-1">
                    {group.items.map((item) => {
                      const itemHref = item.href || (item.tab === 'home' ? '/' : `/${item.tab}`);
                      return (
                        <a
                          key={item.tab}
                          href={itemHref}
                          onClick={(e) => {
                            e.preventDefault();
                            if (item.href) {
                              handleNavigate(item.href, item.tab);
                            } else {
                              setActiveTab(item.tab);
                            }
                            setMobileMenuOpen(false);
                          }}
                          className={`text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm transition-all flex items-center justify-between min-h-[44px] cursor-pointer ${
                            activeTab === item.tab
                              ? 'bg-emerald-50 text-[#14532D] font-bold border border-emerald-300 shadow-2xs'
                              : 'text-stone-700 hover:bg-stone-50 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`p-1.5 rounded-lg shrink-0 ${activeTab === item.tab ? 'bg-emerald-100 text-[#047857]' : 'bg-stone-100 text-stone-600'}`}>
                              {item.icon}
                            </div>
                            <div className="truncate">
                              <div className="font-semibold truncate leading-snug">
                                {lang === 'bn' ? item.labelBn : item.labelEn}
                              </div>
                              {item.descBn && (
                                <div className="text-[10px] text-stone-500 font-normal truncate">
                                  {lang === 'bn' ? item.descBn : ''}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            {item.isHighlight && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#14532D] border border-[#D4AF37]/40">
                                {lang === 'bn' ? 'কুইজ' : 'Quiz'}
                              </span>
                            )}
                            <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Mobile Admin Link if visible */}
              {isAdminVisible && (
                <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
                  <button
                    onClick={() => {
                      if (onNavigateUrl) {
                        onNavigateUrl('/admin');
                      } else {
                        openAdminModal();
                      }
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#14532D] hover:bg-[#047857] flex items-center justify-center gap-2 flex-1 shadow-xs cursor-pointer"
                  >
                    <Lock className="w-4 h-4 text-[#D4AF37]" />
                    <span>{lang === 'bn' ? 'অ্যাডমিন পোর্টাল খুলুন (/admin)' : 'Open Admin Portal (/admin)'}</span>
                  </button>
                  {onHideAdmin && (
                    <button
                      onClick={() => {
                        onHideAdmin();
                        setMobileMenuOpen(false);
                      }}
                      className="ml-2 px-3 py-2 text-xs text-stone-500 hover:text-stone-800 underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'লুকান' : 'Hide'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
