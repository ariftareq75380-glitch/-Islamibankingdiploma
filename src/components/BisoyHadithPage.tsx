/**
 * বিষয়ভিত্তিক আয়াত ও হাদীস — /bisoy-ayat-hadis hub + /bisoy-ayat-hadis/:slug
 * topic pages. One component for both (like DuaLibraryPage.tsx):
 * App.tsx passes the slug from the URL; no slug = the hub.
 * Content comes from src/data/bisoyTopics.ts (verified, bank-error
 * fixes per spec §5 already applied — R1–R8; see data-audit.md).
 * Honesty rules: grading shown exactly as stored — "দা'ঈফ" items keep
 * an honest grey Da'if badge; a null grading shows no badge (never
 * guessed); a null translation shows no translation line (R3);
 * fabricated narrations are dropped, not badged (Ibn Majah 65 removed).
 * On a number conflict (R2) the verified source is the source shown;
 * the book's printed line is noted underneath.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  BISOY_INDEX,
  BISOY_TOPICS,
  BISOY_TOTAL_TOPICS,
  getBisoyTopicBySlug,
  getRelatedBisoyTopics,
  type BisoyItem,
  type BisoyTopic,
} from '../data/bisoyTopics';
import { updateSEOMetadata } from '../utils/seo';
import { normalizeSearchText, searchTextMatches } from '../utils/searchNormalize';
import { gregorianDateParts, toBengaliNumerals } from '../utils/dateUtils';

interface BisoyHadithPageProps {
  lang: 'bn' | 'en';
  slug?: string | null;
  onNavigateUrl: (path: string) => void;
}

function formatDateBn(isoDate: string): string {
  const parts = gregorianDateParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.day} ${parts.monthBn} ${parts.year}`;
}

function GradeBadge({ grading }: { grading: string | null }) {
  if (!grading) return null;
  const g = grading.toLowerCase();
  const isDaif = grading.includes('দা') || grading.includes('দুর্বল') || g.includes("da'if") || g.includes('daif');
  const isHasan = !isDaif && grading.includes('হাসান');
  const cls = isDaif
    ? 'bg-stone-100 border-stone-300 text-stone-600'
    : isHasan
      ? 'bg-[#FDF3D0] border-[#EAD9A0] text-amber-800'
      : 'bg-[#EAF4E8] border-[#C8E0C2] text-emerald-900';
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${cls}`}>
      {isDaif && !grading.includes('দা') ? `দা'ঈফ (${grading})` : grading}
    </span>
  );
}

function ItemCard({ item }: { item: BisoyItem }) {
  const isHadith = item.kind === 'hadith';
  const primarySource = item.verifiedSource ?? item.source;
  const showBookSource = Boolean(item.verifiedSource) && item.verifiedSource !== item.source;
  return (
    <article
      className={`rounded-2xl border p-5 sm:p-8 space-y-3 ${
        isHadith ? 'bg-[#EAF4E8] border-[#C8E0C2]' : 'bg-white border-stone-200'
      }`}
    >
      {item.arabic && (
        <p className="text-xl sm:text-2xl leading-[2] text-stone-900 text-right font-arabic" dir="rtl" lang="ar">
          {item.arabic}
        </p>
      )}
      {item.translation && (
        <p className="text-base sm:text-lg leading-relaxed text-stone-800">{item.translation}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-block px-3 py-1 rounded-full bg-white/80 border border-stone-300 text-xs sm:text-sm font-semibold text-stone-700">
          {isHadith ? 'হাদীস: ' : 'আয়াত: '}
          {primarySource}
        </span>
        {isHadith && <GradeBadge grading={item.grading} />}
      </div>
      {showBookSource && (
        <p className="text-xs text-stone-500 leading-relaxed">বইয়ে ছাপা: {item.source}</p>
      )}
      {item.note && (
        <p className="text-xs text-stone-500 leading-relaxed">নোট: {item.note}</p>
      )}
    </article>
  );
}

export default function BisoyHadithPage({ slug, onNavigateUrl }: BisoyHadithPageProps) {
  const topic = slug ? getBisoyTopicBySlug(slug) : undefined;
  const [search, setSearch] = useState('');

  const filteredTopics = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    if (!q) return BISOY_TOPICS;
    return BISOY_TOPICS.filter(
      (t) => searchTextMatches(t.titleBn, q) || searchTextMatches(t.searchTitle, q) || searchTextMatches(t.hook ?? '', q),
    );
  }, [search]);

  const filteredUpcoming = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    const upcoming = BISOY_INDEX.filter((e) => !e.delivered);
    if (!q) return upcoming;
    return upcoming.filter((e) => searchTextMatches(e.title, q));
  }, [search]);

  const related = useMemo(() => (topic ? getRelatedBisoyTopics(topic, 3) : []), [topic]);

  useEffect(() => {
    if (topic) {
      updateSEOMetadata({
        title: `${topic.searchTitle} | বিষয়ভিত্তিক আয়াত ও হাদীস`,
        description: `${topic.searchTitle} — ${topic.ayatCount}টি আয়াত ও ${topic.hadithCount}টি হাদীস, আরবি, অনুবাদ ও যাচাই করা উৎসসহ।`,
        canonicalPath: `/bisoy-ayat-hadis/${topic.slug}`,
        breadcrumbs: [
          { name: 'হোম', url: '/' },
          { name: 'বিষয়ভিত্তিক আয়াত ও হাদীস', url: '/bisoy-ayat-hadis' },
          { name: topic.titleBn, url: `/bisoy-ayat-hadis/${topic.slug}` },
        ],
      });
    } else {
      updateSEOMetadata({
        title: 'বিষয়ভিত্তিক আয়াত ও হাদীস | ৫৩২টি বিষয়ে কুরআন ও হাদীস',
        description: `বিষয়ভিত্তিক আয়াত ও হাদীস — ${BISOY_TOTAL_TOPICS}টি বিষয়ের সংকলন। ${BISOY_TOPICS.length}টি বিষয় প্রকাশিত: ঈমান, তাওহিদ, সালাত, যাকাত, সাওম, হজসহ — আরবি, অনুবাদ ও যাচাই করা উৎসসহ।`,
        canonicalPath: '/bisoy-ayat-hadis',
        breadcrumbs: [
          { name: 'হোম', url: '/' },
          { name: 'বিষয়ভিত্তিক আয়াত ও হাদীস', url: '/bisoy-ayat-hadis' },
        ],
      });
    }
  }, [topic]);

  // ---- Single topic page ----
  if (topic) {
    const totalItems = topic.ayatCount + topic.hadithCount;
    return (
      <div className="font-bengali bg-stone-50 min-h-screen">
        <div className="bg-emerald-950 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
              <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
              <span className="mx-2">/</span>
              <a href="/bisoy-ayat-hadis" onClick={(e) => { e.preventDefault(); onNavigateUrl('/bisoy-ayat-hadis'); }} className="hover:underline">বিষয়ভিত্তিক আয়াত ও হাদীস</a>
              <span className="mx-2">/</span>
              <span>{topic.titleBn}</span>
            </nav>
            <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">
              {toBengaliNumerals(topic.day)}ম দিন · {toBengaliNumerals(totalItems)}টি আয়াত ও হাদীস
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">{topic.searchTitle}</h1>
            {topic.hook && (
              <p className="mt-4 text-amber-200 text-lg sm:text-2xl leading-relaxed font-semibold max-w-3xl">
                “{topic.hook}”
              </p>
            )}
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {topic.subtopics.map((sub) => (
            <section key={sub.heading} className="space-y-4">
              <h2 className="bg-emerald-800 text-white text-sm sm:text-base font-bold px-4 py-2.5 rounded-xl">
                {sub.heading}
              </h2>
              <div className="space-y-6">
                {sub.items.map((item, i) => (
                  <ItemCard key={`${sub.heading}-${i}`} item={item} />
                ))}
              </div>
            </section>
          ))}

          {/* Related + back to hub */}
          <div className="flex flex-wrap gap-3">
            <a
              href="/bisoy-ayat-hadis"
              onClick={(e) => { e.preventDefault(); onNavigateUrl('/bisoy-ayat-hadis'); }}
              className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
            >
              ← সব বিষয় দেখুন
            </a>
            {related.map((r: BisoyTopic) => (
              <a
                key={r.slug}
                href={`/bisoy-ayat-hadis/${r.slug}`}
                onClick={(e) => { e.preventDefault(); onNavigateUrl(`/bisoy-ayat-hadis/${r.slug}`); }}
                className="bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900 text-sm font-semibold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
              >
                {r.titleBn}
              </a>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---- Hub page ----
  return (
    <div className="font-bengali bg-stone-50 min-h-screen">
      <div className="bg-emerald-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
            <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
            <span className="mx-2">/</span>
            <span>বিষয়ভিত্তিক আয়াত ও হাদীস</span>
          </nav>
          <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">
            বিষয়ভিত্তিক আয়াত ও হাদীস • {toBengaliNumerals(BISOY_TOTAL_TOPICS)}টি বিষয়
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">বিষয়ভিত্তিক আয়াত ও হাদীস</h1>
          <p className="mt-2 text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            ঈমান, তাওহিদ, সালাত, যাকাত, সাওম, হজ — প্রতিটি বিষয়ে কুরআনের আয়াত ও হাদীস, আরবি, অনুবাদ ও যাচাই করা উৎসসহ। প্রতিদিন নতুন একটি বিষয় যোগ হচ্ছে।
          </p>
          <div className="mt-5 max-w-lg">
            <label htmlFor="bisoy-search" className="block text-xs text-emerald-200 mb-1">বিষয় খুঁজুন</label>
            <input
              id="bisoy-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="যেমন: ঈমান, সালাত, যাকাত…"
              className="w-full rounded-lg bg-white text-emerald-950 px-3 py-2.5 text-sm font-semibold border border-emerald-200 focus:outline-none focus:ring-2 focus:ring-amber-400 min-h-[44px]"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {filteredTopics.length === 0 && filteredUpcoming.length === 0 ? (
          <p className="bg-white border border-stone-200 rounded-2xl p-6 text-center text-sm text-stone-600">
            আপনার খোঁজা বিষয়টি পাওয়া যায়নি। অন্য শব্দ লিখে দেখুন।
          </p>
        ) : (
          <>
            {filteredTopics.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTopics.map((t) => (
                  <a
                    key={t.slug}
                    href={`/bisoy-ayat-hadis/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigateUrl(`/bisoy-ayat-hadis/${t.slug}`); }}
                    className="block bg-white border border-stone-200 hover:border-emerald-600 rounded-2xl p-4 sm:p-5 transition-colors min-h-[44px]"
                  >
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FDF3D0] border border-[#EAD9A0] text-amber-800 text-[11px] font-bold">
                      {toBengaliNumerals(t.day)}ম দিন · {formatDateBn(t.deliveredDate)}
                    </span>
                    <h3 className="mt-2 text-base sm:text-lg font-bold text-emerald-950 leading-snug">{t.titleBn}</h3>
                    <p className="mt-1 text-sm text-stone-600 leading-relaxed">
                      {toBengaliNumerals(t.ayatCount)}টি আয়াত · {toBengaliNumerals(t.hadithCount)}টি হাদীস
                    </p>
                    {t.hook && (
                      <p className="mt-2 text-sm text-stone-600 leading-relaxed line-clamp-2">“{t.hook}”</p>
                    )}
                  </a>
                ))}
              </div>
            )}

            {filteredUpcoming.length > 0 && (
              <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
                <h2 className="text-lg font-bold text-emerald-950 mb-1">আসছে</h2>
                <p className="text-sm text-stone-500 mb-4">
                  বাকি {toBengaliNumerals(filteredUpcoming.length)}টি বিষয় প্রতিদিন একটা করে প্রকাশ হবে।
                </p>
                <ul className="divide-y divide-stone-100">
                  {filteredUpcoming.map((e) => (
                    <li key={e.n} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="text-stone-500">
                        <span className="text-stone-400 font-semibold mr-2">{toBengaliNumerals(e.n)}</span>
                        {e.title}
                      </span>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-stone-500 text-[11px] font-semibold">
                        আসছে · {formatDateBn(e.scheduledDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
