import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, ChevronRight, Eye, PenLine } from 'lucide-react';
import { Article } from '../types';
import { StorageService } from '../services/storage';
import { gregorianDateParts } from '../utils/dateUtils';

// Real per-article read counts from Supabase (null = analytics not set up yet).
// Same hook as in HomeArticleSections / ArticlesSection — kept local so this
// section stays self-contained.
const useArticleViewCounts = (articles: Article[]): Record<string, number> | null => {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const slugKey = articles.map((a) => a.slug).filter(Boolean).join('|');
  useEffect(() => {
    let cancelled = false;
    StorageService.getArticleViewCounts(slugKey.split('|').filter(Boolean)).then((map) => {
      if (!cancelled) setCounts(map);
    });
    return () => {
      cancelled = true;
    };
  }, [slugKey]);
  return counts;
};

export interface HubLink {
  code: string;
  description: string;
}

interface CategoryArticleSectionProps {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
  articles: Article[];
  onOpenArticle: (article: Article) => void;
  onNavigateUrl: (path: string) => void;
  onOpenSubject?: (code: string) => void;
  viewAllHref: string;
  viewAllLabel: string;
  variant: 'cards' | 'rows';
  // Extra rows below the article list (e.g. the Islamic Writing section's
  // subject-hub rows). Rendered only for the 'rows' variant.
  hubLinks?: HubLink[];
  // "আপনার লেখাও এখানে জায়গা পেতে পারে" note with a submit link.
  showSubmitNote?: boolean;
  lang: 'bn' | 'en';
}

// Generic homepage section for a category of articles — used for the
// "ইসলামী অর্থনীতি" cards and the "ইসলামী লেখা" dated rows. Renders only
// live article data (never hardcoded lists); hides completely when there
// is nothing to show and no hub links either.
export const CategoryArticleSection: React.FC<CategoryArticleSectionProps> = ({
  id,
  eyebrow,
  title,
  intro,
  articles,
  onOpenArticle,
  onNavigateUrl,
  onOpenSubject,
  viewAllHref,
  viewAllLabel,
  variant,
  hubLinks,
  showSubmitNote,
  lang
}) => {
  // Hook first — before the early return below, so the hook order never changes.
  const viewCounts = useArticleViewCounts(articles);
  const hasContent = articles.length > 0 || (hubLinks && hubLinks.length > 0);
  if (!hasContent) return null;

  const getArticleHref = (art: Article): string =>
    art.slug ? `/diploma/${art.slug}` : `/diploma/${art.id}`;

  return (
    <section id={id} className="py-8 sm:py-10 bg-white border-b border-stone-200 font-sans scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-5 gap-3">
          <div>
            <div className="text-xs font-bold text-[#047857] uppercase tracking-wider mb-1">
              {eyebrow}
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-stone-900 font-bengali">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed font-bengali max-w-2xl">
              {intro}
            </p>
          </div>
          <a
            href={viewAllHref}
            onClick={(e) => {
              e.preventDefault();
              onNavigateUrl(viewAllHref);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs sm:text-sm font-semibold text-[#047857] shadow-xs hover:shadow-sm transition-all w-fit cursor-pointer shrink-0"
          >
            <span>{viewAllLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {variant === 'cards' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((art) => (
              <a
                key={art.id}
                href={getArticleHref(art)}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenArticle(art);
                }}
                className="group flex flex-col justify-between bg-white rounded-2xl border border-stone-200 hover:border-[#047857]/60 hover:shadow-md transition-all overflow-hidden cursor-pointer"
              >
                {art.coverImage ? (
                  <div className="relative h-44 w-full overflow-hidden bg-stone-100">
                    <img
                      src={art.coverImage}
                      alt={lang === 'bn' ? art.titleBn : art.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/60 text-white backdrop-blur-xs">
                        {lang === 'bn' ? art.categoryBn : art.category}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-gradient-to-br from-emerald-950 via-[#14532D] to-teal-900 text-white flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                      <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>{lang === 'bn' ? art.categoryBn : art.category}</span>
                    </span>
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-stone-900 text-base group-hover:text-[#047857] transition-colors leading-snug mb-2 font-bengali">
                      {lang === 'bn' ? art.titleBn : art.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 font-bengali line-clamp-3 leading-relaxed">
                      {lang === 'bn' ? art.summaryBn : art.summary}
                    </p>
                  </div>
                  <div className="pt-3 mt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                    <span className="flex items-center gap-2 truncate max-w-[70%]">
                      <span className="truncate">{art.author}</span>
                      {viewCounts !== null && (
                        <span className="flex items-center gap-1 shrink-0">
                          <Eye className="w-3.5 h-3.5 text-emerald-700" />
                          <span>{viewCounts[art.slug] ?? 0} {lang === 'bn' ? 'বার পড়া' : 'reads'}</span>
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                      <span>{lang === 'bn' ? 'পড়ুন' : 'Read'}</span>
                      <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden divide-y divide-stone-100">
            {articles.map((art) => {
              const parts = gregorianDateParts(art.publishedAt || art.publishedDate);
              return (
                <a
                  key={art.id}
                  href={getArticleHref(art)}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenArticle(art);
                  }}
                  className="group flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 hover:bg-emerald-50/50 transition-colors cursor-pointer"
                >
                  {parts ? (
                    <span className="shrink-0 w-14 text-center rounded-xl bg-emerald-50 border border-emerald-100 px-2 py-1.5">
                      <span className="block text-lg font-bold text-[#14532D] leading-none">{parts.day}</span>
                      <span className="block text-[10px] text-stone-500 mt-1 leading-none">{parts.monthBn} {parts.year}</span>
                    </span>
                  ) : (
                    <span className="shrink-0 w-14 text-center rounded-xl bg-emerald-50 border border-emerald-100 px-2 py-1.5">
                      <BookOpen className="w-5 h-5 text-[#047857] mx-auto" />
                    </span>
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block text-[11px] font-bold text-[#a97e14] mb-0.5">
                      {lang === 'bn' ? art.categoryBn : art.category}
                      {art.author && art.author !== 'Admin' ? ` · ${art.author}` : ''}
                    </span>
                    <span className="block text-sm sm:text-base font-bold text-stone-900 group-hover:text-[#047857] transition-colors leading-snug">
                      {lang === 'bn' ? art.titleBn : art.title}
                    </span>
                    {viewCounts !== null && (
                      <span className="mt-1 flex items-center gap-1 text-[11px] text-stone-500">
                        <Eye className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{viewCounts[art.slug] ?? 0} {lang === 'bn' ? 'বার পড়া' : 'reads'}</span>
                      </span>
                    )}
                  </span>
                  <ChevronRight className="w-5 h-5 text-stone-300 group-hover:text-[#047857] shrink-0 transition-colors" />
                </a>
              );
            })}

            {hubLinks?.map((link) => (
              <button
                key={link.code}
                onClick={() => onOpenSubject?.(link.code)}
                className="w-full text-left flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 hover:bg-emerald-50/50 transition-colors cursor-pointer group"
              >
                <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#14532D] text-white whitespace-nowrap">
                  {lang === 'bn' ? `কোড ${link.code} · টপিকভিত্তিক` : `Code ${link.code} · Topics`}
                </span>
                <span className="flex-1 min-w-0 text-sm text-stone-700 leading-snug group-hover:text-[#047857] transition-colors">
                  {link.description}
                </span>
                <ChevronRight className="w-5 h-5 text-stone-300 group-hover:text-[#047857] shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        )}

        {showSubmitNote && (
          <p className="mt-4 text-xs sm:text-sm text-stone-600 font-bengali">
            {lang === 'bn' ? 'আপনার লেখাও এখানে জায়গা পেতে পারে — ' : 'Your writing could appear here too — '}
            <button
              onClick={() => onNavigateUrl('/submit-article')}
              className="inline-flex items-center gap-1 font-bold text-[#047857] hover:text-[#14532D] cursor-pointer"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'লেখা পাঠান' : 'Submit your writing'}</span>
            </button>
          </p>
        )}
      </div>
    </section>
  );
};
