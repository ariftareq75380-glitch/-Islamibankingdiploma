/**
 * দোয়ার ভান্ডার — /dua hub + /dua/:slug single-dua pages.
 * One component for both (like NamazSomoyPage takes a district prop):
 * App.tsx passes the slug from the URL; no slug = the hub.
 * Content comes from src/data/duas.ts (verified, used as-is — Arabic and
 * grading strings are never re-worded; disputed gradings are shown
 * exactly as stored, and a null hisnulMuslimNo shows no number at all).
 */
import { useEffect, useMemo, useState } from 'react';
import { DUAS, DUA_CATEGORIES, getDuaBySlug, getRelatedDuas, type Dua } from '../data/duas';
import { updateSEOMetadata } from '../utils/seo';
import { normalizeSearchText, searchTextMatches } from '../utils/searchNormalize';

interface DuaLibraryPageProps {
  lang: 'bn' | 'en';
  slug?: string | null;
  onNavigateUrl: (path: string) => void;
}

function SourceLine({ dua }: { dua: Dua }) {
  return (
    <p className="text-sm leading-relaxed text-stone-700">
      <span className="font-bold text-emerald-950">উৎস: </span>
      {dua.sourceCollection} {dua.sourceNumber}
      <span className="text-stone-500"> — </span>
      <span className="font-semibold text-stone-800">{dua.sourceGrading}</span>
      {dua.hisnulMuslimNo !== null && (
        <span className="text-stone-500"> • হিসনুল মুসলিম {dua.hisnulMuslimNo}</span>
      )}
    </p>
  );
}

function DuaCard({ dua, onNavigateUrl }: { dua: Dua; onNavigateUrl: (path: string) => void }) {
  return (
    <a
      href={`/dua/${dua.slug}`}
      onClick={(e) => { e.preventDefault(); onNavigateUrl(`/dua/${dua.slug}`); }}
      className="block bg-white border border-stone-200 hover:border-emerald-600 rounded-2xl p-4 sm:p-5 transition-colors min-h-[44px]"
    >
      <p className="text-[11px] font-semibold text-amber-700">{dua.category}</p>
      <h3 className="mt-1 text-base sm:text-lg font-bold text-emerald-950 leading-snug">{dua.titleBn}</h3>
      <p className="mt-2 text-base sm:text-lg text-stone-800 leading-relaxed text-right" dir="rtl" lang="ar">
        {dua.arabic}
      </p>
      <p className="mt-2 text-sm text-stone-600 leading-relaxed line-clamp-2">{dua.meaning}</p>
      <p className="mt-2 text-xs text-stone-500">
        {dua.sourceCollection} {dua.sourceNumber} • {dua.sourceGrading}
      </p>
    </a>
  );
}

export default function DuaLibraryPage({ slug, onNavigateUrl }: DuaLibraryPageProps) {
  const dua = slug ? getDuaBySlug(slug) : undefined;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    return DUAS.filter((d) => {
      if (category !== 'ALL' && d.category !== category) return false;
      if (!q) return true;
      return (
        searchTextMatches(d.titleBn, q) ||
        searchTextMatches(d.meaning, q) ||
        searchTextMatches(d.transliteration, q) ||
        searchTextMatches(d.sourceCollection, q) ||
        searchTextMatches(d.category, q)
      );
    });
  }, [search, category]);

  const related = useMemo(() => (dua ? getRelatedDuas(dua, 3) : []), [dua]);

  useEffect(() => {
    if (dua) {
      updateSEOMetadata({
        title: `${dua.titleBn} | দোয়ার ভান্ডার`,
        description: `${dua.titleBn} — ${dua.meaning} উৎস: ${dua.sourceCollection} ${dua.sourceNumber} (${dua.sourceGrading})।`,
        canonicalPath: `/dua/${dua.slug}`,
        breadcrumbs: [
          { name: 'হোম', url: '/' },
          { name: 'দোয়ার ভান্ডার', url: '/dua' },
          { name: dua.titleBn, url: `/dua/${dua.slug}` },
        ],
        faq: dua.faqs.map((f) => ({ question: f.q, answer: f.a })),
      });
    } else {
      updateSEOMetadata({
        title: 'দোয়ার ভান্ডার | প্রতিদিনের দোয়া, আরবি, উচ্চারণ ও অর্থসহ',
        description: 'প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের ১৩৯টি যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।',
        canonicalPath: '/dua',
        breadcrumbs: [
          { name: 'হোম', url: '/' },
          { name: 'দোয়ার ভান্ডার', url: '/dua' },
        ],
      });
    }
  }, [dua]);

  // ---- Single dua page ----
  if (dua) {
    return (
      <div className="font-bengali bg-stone-50 min-h-screen">
        <div className="bg-emerald-950 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
              <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
              <span className="mx-2">/</span>
              <a href="/dua" onClick={(e) => { e.preventDefault(); onNavigateUrl('/dua'); }} className="hover:underline">দোয়ার ভান্ডার</a>
              <span className="mx-2">/</span>
              <span>{dua.titleBn}</span>
            </nav>
            <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">{dua.category}</p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">{dua.titleBn}</h1>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {/* Arabic */}
          <section className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-8">
            <p className="text-2xl sm:text-3xl lg:text-4xl leading-[2] text-stone-900 text-right font-medium" dir="rtl" lang="ar">
              {dua.arabic}
            </p>
          </section>

          {/* Transliteration + meaning */}
          <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-emerald-950 mb-1">উচ্চারণ</h2>
              <p className="text-base sm:text-lg leading-relaxed text-stone-800">{dua.transliteration}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-emerald-950 mb-1">অর্থ</h2>
              <p className="text-base sm:text-lg leading-relaxed text-stone-800">{dua.meaning}</p>
            </div>
          </section>

          {/* Source + when to read */}
          <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-emerald-950 mb-1">উৎস ও মান</h2>
              <SourceLine dua={dua} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-emerald-950 mb-1">কখন পড়বেন</h2>
              <p className="text-sm sm:text-base leading-relaxed text-stone-700">{dua.whenToRead}</p>
            </div>
            {dua.fazilat && (
              <div>
                <h2 className="text-sm font-bold text-emerald-950 mb-1">ফজিলত</h2>
                <p className="text-sm sm:text-base leading-relaxed text-stone-700">{dua.fazilat}</p>
              </div>
            )}
          </section>

          {/* FAQ */}
          {dua.faqs.length > 0 && (
            <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
              <h2 className="text-lg font-bold text-emerald-950 mb-3">সচরাচর জিজ্ঞাসা</h2>
              <div className="space-y-4">
                {dua.faqs.map((f) => (
                  <div key={f.q}>
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base">{f.q}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-stone-600">{f.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related + back to hub */}
          <div className="flex flex-wrap gap-3">
            <a
              href="/dua"
              onClick={(e) => { e.preventDefault(); onNavigateUrl('/dua'); }}
              className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
            >
              ← দোয়ার ভান্ডারে ফিরুন
            </a>
            {related.map((r) => (
              <a
                key={r.slug}
                href={`/dua/${r.slug}`}
                onClick={(e) => { e.preventDefault(); onNavigateUrl(`/dua/${r.slug}`); }}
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
            <span>দোয়ার ভান্ডার</span>
          </nav>
          <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">দোয়ার ভান্ডার • ১৩৯টি যাচাই করা দোয়া</p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">দোয়ার ভান্ডার</h1>
          <p className="mt-2 text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।
          </p>
          <div className="mt-5 max-w-lg">
            <label htmlFor="dua-search" className="block text-xs text-emerald-200 mb-1">দোয়া খুঁজুন</label>
            <input
              id="dua-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="যেমন: ঘুমানোর দোয়া, ইফতার, ঋণ…"
              className="w-full rounded-lg bg-white text-emerald-950 px-3 py-2.5 text-sm font-semibold border border-emerald-200 focus:outline-none focus:ring-2 focus:ring-amber-400 min-h-[44px]"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Category filter */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="বিভাগ">
          <button
            type="button"
            onClick={() => setCategory('ALL')}
            className={`px-4 py-2.5 rounded-full text-sm font-bold min-h-[44px] ${category === 'ALL' ? 'bg-emerald-800 text-white' : 'bg-white border border-stone-300 text-emerald-900 hover:border-emerald-700'}`}
          >
            সবগুলো ({DUAS.length})
          </button>
          {DUA_CATEGORIES.map((c) => {
            const n = DUAS.filter((d) => d.category === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-4 py-2.5 rounded-full text-sm font-bold min-h-[44px] ${category === c ? 'bg-emerald-800 text-white' : 'bg-white border border-stone-300 text-emerald-900 hover:border-emerald-700'}`}
              >
                {c} ({n})
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <p className="bg-white border border-stone-200 rounded-2xl p-6 text-center text-sm text-stone-600">
            আপনার খোঁজা দোয়াটি পাওয়া যায়নি। অন্য শব্দ লিখে দেখুন, অথবা বিভাগ বদলে দেখুন।
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((d) => (
              <DuaCard key={d.slug} dua={d} onNavigateUrl={onNavigateUrl} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
