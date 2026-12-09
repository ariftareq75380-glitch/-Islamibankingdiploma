import React from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import { getTodayHadiths, type DailyHadith } from '../data/dailyHadiths';
import { gregorianDateParts, toBengaliNumerals } from '../utils/dateUtils';

// Homepage "আজকের হাদীস" section — the DuaHomeSection card is the model
// (soft gold-to-green gradient card, gold icon tile, green icon).
// One featured hadith in full (big Arabic → meaning → gold source line);
// the other three as compact rows (theme badge + first line of meaning).
// Never 4 full Arabic blocks on the homepage — that would be a wall.
// Date-driven: when today's entry is not published yet, the latest
// available day shows WITH its own date (never a wrong "আজকের" label).
function formatDateBn(isoDate: string): string {
  const parts = gregorianDateParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.day} ${parts.monthBn} ${parts.year}`;
}

function SourceLine({ hadith }: { hadith: DailyHadith }) {
  return (
    <p className="text-xs sm:text-sm font-semibold text-amber-700 leading-relaxed">
      {hadith.source}
      {hadith.grading ? ` • ${hadith.grading}` : ''}
    </p>
  );
}

interface HadithHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export const HadithHomeSection: React.FC<HadithHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  const { entry, isToday } = getTodayHadiths();
  const [featured, ...rest] = entry.hadiths;
  if (!featured) return null;
  const dateLabel = formatDateBn(entry.date);

  return (
    <section
      className="px-4 py-3 font-bengali"
      aria-label={lang === 'bn' ? 'আজকের হাদীস' : "Today's Hadith"}
    >
      <div className="max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-amber-50 via-[#FCF8E9] to-emerald-50 border border-[#E7D9A8] rounded-2xl shadow-sm px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#F5E6B8] border border-[#E3C878] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-[#047857]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#14532D] leading-tight">
                  {lang === 'bn' ? 'আজকের হাদীস' : "Today's Hadith"}
                </h2>
                <p className="text-xs text-stone-500 leading-snug">
                  {isToday
                    ? `${dateLabel} · ${toBengaliNumerals(entry.day)}ম দিনের ৪টি হাদীস`
                    : `${dateLabel} · সর্বশেষ ${toBengaliNumerals(entry.day)}ম দিনের হাদীস`}
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigateUrl('/ajker-hadis')}
              className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#14532D] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব হাদীস দেখুন' : 'View all hadiths'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Featured hadith — full */}
          <div className="mt-3 bg-white/70 border border-[#E7D9A8] rounded-xl px-4 py-3">
            <span className="inline-block px-2.5 py-1 rounded-full bg-[#FDF3D0] border border-[#EAD9A0] text-amber-800 text-[11px] font-bold">
              {featured.theme}
            </span>
            {featured.arabic && (
              <p className="mt-2 text-xl sm:text-2xl leading-[1.9] text-stone-900 text-right font-arabic" dir="rtl" lang="ar">
                {featured.arabic}
              </p>
            )}
            <p className="mt-2 text-sm sm:text-base leading-relaxed text-stone-800">{featured.bengali}</p>
            <div className="mt-2">
              <SourceLine hadith={featured} />
            </div>
          </div>

          {/* The other three — compact rows */}
          <div className="mt-2 space-y-2">
            {rest.map((h) => (
              <button
                key={h.source}
                onClick={() => onNavigateUrl('/ajker-hadis')}
                className="w-full text-left bg-white/50 hover:bg-white/80 border border-stone-200/70 rounded-xl px-3 py-2.5 transition-colors cursor-pointer"
              >
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#EAF4E8] border border-[#C8E0C2] text-emerald-900 text-[11px] font-bold">
                  {h.theme}
                </span>
                <span className="block mt-1 text-sm leading-relaxed text-stone-700 line-clamp-1">
                  {h.bengali}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
