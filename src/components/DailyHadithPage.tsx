/**
 * আজকের হাদীস — /ajker-hadis (one page; the content changes with the
 * date). Today's 4 hadiths in full cards + prev/next day buttons +
 * a compact day archive (Day 1–N). Date-driven: when today's entry is
 * not published yet, the latest available day shows WITH its own date
 * (never a wrong "আজকের" label). Grading shown exactly as stored;
 * a null grading shows no badge (never invented).
 */
import { useEffect, useMemo, useState } from 'react';
import { DAILY_HADITH_DAYS, getHadithsByDay, getTodayHadiths, type DailyHadith } from '../data/dailyHadiths';
import { updateSEOMetadata } from '../utils/seo';
import { gregorianDateParts, toBengaliNumerals } from '../utils/dateUtils';

interface DailyHadithPageProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

function formatDateBn(isoDate: string): string {
  const parts = gregorianDateParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.day} ${parts.monthBn} ${parts.year}`;
}

function HadithCard({ hadith }: { hadith: DailyHadith }) {
  return (
    <article className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 space-y-4">
      <span className="inline-block px-3 py-1 rounded-full bg-[#FDF3D0] border border-[#EAD9A0] text-amber-800 text-xs font-bold">
        {hadith.theme}
      </span>
      {hadith.arabic && (
        <p className="text-2xl sm:text-3xl leading-[2] text-stone-900 text-right font-arabic" dir="rtl" lang="ar">
          {hadith.arabic}
        </p>
      )}
      <div>
        <h2 className="text-sm font-bold text-emerald-950 mb-1">অর্থ</h2>
        <p className="text-base sm:text-lg leading-relaxed text-stone-800">{hadith.bengali}</p>
      </div>
      <p className="inline-block px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-sm font-semibold text-amber-800">
        {hadith.source}
        {hadith.grading ? ` • ${hadith.grading}` : ''}
      </p>
    </article>
  );
}

export default function DailyHadithPage({ onNavigateUrl }: DailyHadithPageProps) {
  const today = useMemo(() => getTodayHadiths(), []);
  const [day, setDay] = useState<number>(today.entry.day);
  const entry = getHadithsByDay(day) ?? today.entry;
  const isToday = entry.day === today.entry.day && today.isToday;
  const hasPrev = entry.day > 1;
  const hasNext = entry.day < today.entry.day;

  useEffect(() => {
    updateSEOMetadata({
      title: isToday
        ? `আজকের হাদীস | ${formatDateBn(entry.date)}`
        : `হাদীস — ${toBengaliNumerals(entry.day)}ম দিন (${formatDateBn(entry.date)}) | আজকের হাদীস`,
      description: `${entry.hadiths[0]?.bengali ?? ''} উৎস: ${entry.hadiths[0]?.source ?? ''}। প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।`,
      canonicalPath: '/ajker-hadis',
      breadcrumbs: [
        { name: 'হোম', url: '/' },
        { name: 'আজকের হাদীস', url: '/ajker-hadis' },
      ],
    });
  }, [entry, isToday]);

  return (
    <div className="font-bengali bg-stone-50 min-h-screen">
      <div className="bg-emerald-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
            <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
            <span className="mx-2">/</span>
            <span>আজকের হাদীস</span>
          </nav>
          <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">
            {formatDateBn(entry.date)} · {toBengaliNumerals(entry.day)}ম দিন
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">আজকের হাদীস</h1>
          <p className="mt-2 text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            {isToday
              ? 'প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।'
              : `আজকের হাদীস এখনো প্রকাশ হয়নি — ${formatDateBn(entry.date)}-এর সর্বশেষ ${toBengaliNumerals(entry.day)}ম দিনের হাদীস দেখছেন।`}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {entry.hadiths.map((h) => (
          <HadithCard key={h.source} hadith={h} />
        ))}

        {/* Prev / next day */}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => setDay(entry.day - 1)}
            className="bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900 text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            ← আগের দিন
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => setDay(entry.day + 1)}
            className="bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900 text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            পরের দিন →
          </button>
          <a
            href="/bisoy-ayat-hadis"
            onClick={(e) => { e.preventDefault(); onNavigateUrl('/bisoy-ayat-hadis'); }}
            className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
          >
            বিষয়ভিত্তিক আয়াত ও হাদীস দেখুন
          </a>
        </div>

        {/* Day archive */}
        <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
          <h2 className="text-lg font-bold text-emerald-950 mb-3">আগের দিনগুলো</h2>
          <div className="flex flex-wrap gap-2">
            {[...DAILY_HADITH_DAYS].sort((a, b) => b.day - a.day).map((d) => (
              <button
                key={d.day}
                type="button"
                onClick={() => setDay(d.day)}
                className={`px-3 py-2 rounded-full text-xs sm:text-sm font-bold min-h-[40px] cursor-pointer ${
                  d.day === entry.day
                    ? 'bg-emerald-800 text-white'
                    : 'bg-white border border-stone-300 text-emerald-900 hover:border-emerald-700'
                }`}
              >
                {toBengaliNumerals(d.day)}ম দিন · {formatDateBn(d.date)}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
