import React from 'react';
import { Article } from '../types';
import { Newspaper, Calendar, ArrowRight } from 'lucide-react';

// The category value the admin forms write for an education-news article.
// Both article editors (AdminPanel + ContentEditorModal) offer
// 'শিক্ষা সংবাদ' in their category dropdown; the English value is
// what AdminPanel stores in `category` for it.
export const EDUCATION_NEWS_CATEGORY_BN = 'শিক্ষা সংবাদ';
export const EDUCATION_NEWS_CATEGORY_EN = 'Education News';

export const isEducationNews = (a: Article): boolean =>
  a.categoryBn === EDUCATION_NEWS_CATEGORY_BN || a.category === EDUCATION_NEWS_CATEGORY_EN;

// Published news, newest first (same date rule as
// RecentArticlesSection: publishedAt, falling back to publishedDate).
export const getEducationNews = (articles: Article[]): Article[] =>
  articles
    .filter((a) => isEducationNews(a) && a.status !== 'draft' && !a.isDraft)
    .sort((a, b) => {
      const timeA = a.publishedAt
        ? new Date(a.publishedAt).getTime()
        : a.publishedDate
          ? new Date(a.publishedDate).getTime()
          : 0;
      const timeB = b.publishedAt
        ? new Date(b.publishedAt).getTime()
        : b.publishedDate
          ? new Date(b.publishedDate).getTime()
          : 0;
      return timeB - timeA;
    });

const getArticleHref = (art: Article): string => {
  if (art.slug) {
    return art.slug.startsWith('diploma/') ? `/${art.slug}` : `/diploma/${art.slug}`;
  }
  return `/diploma/${art.id}`;
};

const getDisplayDate = (art: Article): string => art.publishedAt || art.publishedDate || '';

const getTitle = (art: Article, lang: 'bn' | 'en'): string =>
  lang === 'bn' ? art.titleBn || art.title : art.title || art.titleBn;

const getSummary = (art: Article, lang: 'bn' | 'en'): string =>
  lang === 'bn' ? art.summaryBn || art.summary : art.summary || art.summaryBn;

interface EducationNewsProps {
  articles: Article[];
  onOpenArticle: (article: Article) => void;
  onNavigateUrl?: (path: string) => void;
  lang: 'bn' | 'en';
  // CLS guard (PageSpeed mobile, Dec 2026): false until the first live
  // load has settled (App.tsx isLiveDataReady). While false the home
  // section renders fixed-height skeleton cards in the live layout
  // instead of the one-line empty state (the bundled fallback has no
  // news, so the section would grow from one line to three cards when
  // live data lands and shift everything below it). Defaults true.
  dataReady?: boolean;
}

/**
 * Full /education-news list page. Reads only published articles whose
 * category is "শিক্ষা সংবাদ" — no new table, no placeholder or fake
 * news is ever shown. Until the owner publishes the first news article,
 * visitors see the honest empty state.
 */
export const EducationNewsPage: React.FC<EducationNewsProps> = ({
  articles,
  onOpenArticle,
  lang
}) => {
  const news = React.useMemo(() => getEducationNews(articles), [articles]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 font-bengali">
      <div className="mb-6 border-b border-stone-200 pb-4">
        <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
          {lang === 'bn' ? 'এনটিআরসিএ ও শিক্ষা' : 'NTRCA & Education'}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
          {lang === 'bn' ? 'শিক্ষা সংবাদ' : 'Education News'}
        </h1>
        <p className="text-sm text-stone-600 mt-2 max-w-2xl leading-relaxed">
          {lang === 'bn'
            ? 'এনটিআরসিএ শিক্ষক নিবন্ধন ও নিয়োগ, পরীক্ষার তারিখ, ফলাফল, বিজ্ঞপ্তি এবং শিক্ষা বিষয়ক যাচাই করা খবর — সহজ বাংলায়, উৎসসহ।'
            : 'Verified NTRCA teacher registration and recruitment news, exam dates, results, circulars and education updates — in simple Bengali, with sources.'}
        </p>
      </div>

      {news.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center max-w-lg mx-auto shadow-xs">
          <Newspaper className="w-10 h-10 text-stone-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-900 mb-1">
            {lang === 'bn' ? 'এই মুহূর্তে কোনো শিক্ষা সংবাদ নেই' : 'No education news right now'}
          </h3>
          <p className="text-xs text-stone-500 mb-4 leading-relaxed">
            {lang === 'bn'
              ? 'নতুন কোনো যাচাই করা শিক্ষা সংবাদ প্রকাশিত হলেই এখানে দেখতে পাবেন।'
              : 'New verified education news will appear here as soon as it is published.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {news.map((art) => {
            const href = getArticleHref(art);
            return (
              <a
                key={art.id}
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenArticle(art);
                }}
                className="group flex flex-col justify-between bg-white rounded-2xl border border-stone-200 hover:border-[#047857]/60 hover:shadow-md transition-all duration-200 overflow-hidden"
              >
                <div>
                  <div className="p-4 bg-gradient-to-br from-emerald-950 via-[#14532D] to-teal-900 text-white flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                      <Newspaper className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>{lang === 'bn' ? EDUCATION_NEWS_CATEGORY_BN : EDUCATION_NEWS_CATEGORY_EN}</span>
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-stone-500 mb-2">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-stone-400" />
                        <span>{getDisplayDate(art)}</span>
                      </span>
                    </div>
                    <h3 className="font-bold text-stone-900 text-base group-hover:text-[#047857] transition-colors leading-snug mb-2.5 font-bengali">
                      {getTitle(art, lang)}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 font-bengali line-clamp-3 leading-relaxed mb-4">
                      {getSummary(art, lang)}
                    </p>
                  </div>
                </div>
                <div className="p-4 border-t border-stone-100 bg-stone-50/60 flex items-center justify-between text-xs text-stone-500">
                  <span className="font-semibold text-[#047857]">
                    {lang === 'bn' ? 'বিস্তারিত পড়ুন' : 'Read details'}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#047857] group-hover:translate-x-0.5 transition-transform" />
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Compact homepage section. Always rendered so visitors discover the new
 * section; when no news exists yet it shows a single honest line
 * instead of cards (never fake news).
 */
export const EducationNewsHomeSection: React.FC<EducationNewsProps> = ({
  articles,
  onOpenArticle,
  onNavigateUrl,
  lang,
  dataReady = true
}) => {
  const news = React.useMemo(() => getEducationNews(articles).slice(0, 3), [articles]);

  // Live data not in yet: three skeleton cards in the exact live layout
  // (same section/container/grid classes, same card footprint) so the
  // page height does not change when the real cards land.
  if (!dataReady) {
    return (
      <section className="py-10 sm:py-14 bg-white border-b border-stone-200 font-sans" aria-hidden="true">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3 animate-pulse">
            <div>
              <div className="h-3 w-28 bg-stone-200 rounded mb-1.5" />
              <div className="h-7 w-64 max-w-[70vw] bg-stone-200 rounded" />
            </div>
            <div className="h-9 w-24 bg-stone-200 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-stone-100 overflow-hidden min-h-[228px] animate-pulse"
              >
                <div className="p-5">
                  <div className="h-3 w-24 bg-stone-200 rounded mb-2" />
                  <div className="h-5 w-full bg-stone-200 rounded mb-2.5" />
                  <div className="h-5 w-2/3 bg-stone-200 rounded mb-2.5" />
                  <div className="h-3 w-full bg-stone-100 rounded mb-1.5" />
                  <div className="h-3 w-full bg-stone-100 rounded mb-1.5" />
                  <div className="h-3 w-3/4 bg-stone-100 rounded" />
                </div>
                <div className="p-4 border-t border-stone-100 bg-stone-50/60 flex items-center justify-between">
                  <div className="h-3 w-20 bg-stone-200 rounded" />
                  <div className="h-3 w-4 bg-stone-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const handleViewAll = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onNavigateUrl) {
      onNavigateUrl('/education-news');
    } else if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/education-news');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <section className="py-10 sm:py-14 bg-white border-b border-stone-200 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857] tracking-wider uppercase mb-1">
              <Newspaper className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{lang === 'bn' ? 'এনটিআরসিএ ও শিক্ষা' : 'NTRCA & Education'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-stone-900">
              {lang === 'bn' ? 'সাম্প্রতিক শিক্ষা সংবাদ' : 'Recent Education News'}
            </h2>
          </div>
          <a
            href="/education-news"
            onClick={handleViewAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs sm:text-sm font-semibold text-[#047857] shadow-xs hover:shadow-sm transition-all w-fit cursor-pointer"
          >
            <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
            <ArrowRight className="w-4 h-4 text-[#047857]" />
          </a>
        </div>

        {news.length === 0 ? (
          <p className="text-sm text-stone-500 leading-relaxed">
            {lang === 'bn'
              ? 'এই মুহূর্তে কোনো শিক্ষা সংবাদ নেই — নতুন যাচাই করা খবর প্রকাশিত হলেই এখানে দেখতে পাবেন।'
              : 'No education news right now — new verified news will appear here as soon as it is published.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {news.map((art) => {
              const href = getArticleHref(art);
              return (
                <a
                  key={art.id}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenArticle(art);
                  }}
                  className="group flex flex-col justify-between bg-white rounded-2xl border border-stone-200 hover:border-[#047857]/60 hover:shadow-md transition-all duration-200 overflow-hidden"
                >
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-stone-500 mb-2">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-stone-400" />
                        <span>{getDisplayDate(art)}</span>
                      </span>
                    </div>
                    <h3 className="font-bold text-stone-900 text-base group-hover:text-[#047857] transition-colors leading-snug mb-2.5 font-bengali">
                      {getTitle(art, lang)}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 font-bengali line-clamp-3 leading-relaxed">
                      {getSummary(art, lang)}
                    </p>
                  </div>
                  <div className="p-4 border-t border-stone-100 bg-stone-50/60 flex items-center justify-between text-xs text-stone-500">
                    <span className="font-semibold text-[#047857]">
                      {lang === 'bn' ? 'বিস্তারিত পড়ুন' : 'Read details'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#047857] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
