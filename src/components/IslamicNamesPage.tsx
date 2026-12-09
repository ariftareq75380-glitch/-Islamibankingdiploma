/**
 * ইসলামিক নাম — /islamic-names hub + /islamic-names/chele|meye (gender
 * pages) + /islamic-names/chele|meye/:letter (letter pages, e.g.
 * "অ দিয়ে ছেলেদের ইসলামিক নাম").
 * One component for all three (like DuaLibraryPage): App.tsx passes the
 * sub-path from the URL; resolveNamesRoute() validates it (invalid =
 * real 404, never the hub).
 * Content comes from src/data/islamicNames.ts (verified, used as-is —
 * Arabic and meanings are never re-worded; a null source shows no
 * source line at all, instead of a guessed one).
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ISLAMIC_NAMES,
  getLetterPages,
  getNamesByGender,
  getNamesByGenderLetter,
  genderLabel,
  letterPageTitle,
  resolveNamesRoute,
  namesRouteTitle,
  namesRouteDescription,
  namesRouteCanonicalPath,
  type IslamicName,
  type NameGender,
  type NamesRoute,
} from '../data/islamicNames';
import { updateSEOMetadata } from '../utils/seo';
import { normalizeSearchText, searchTextMatches } from '../utils/searchNormalize';

interface IslamicNamesPageProps {
  lang: 'bn' | 'en';
  /** Sub-path after /islamic-names: '', 'chele', 'meye', 'chele/aa', ... */
  subpath?: string | null;
  onNavigateUrl: (path: string) => void;
}

function NameCard({ name }: { name: IslamicName }) {
  return (
    <article className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-emerald-950 leading-snug">{name.nameBn}</h3>
          <p className="mt-1 text-sm text-stone-600 leading-relaxed">
            <span className="font-bold text-emerald-950">অর্থ: </span>
            {name.meaning}
          </p>
        </div>
        <span
          className={`shrink-0 text-[11px] font-bold px-2 py-1 rounded-full border ${
            name.gender === 'chele'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {name.gender === 'chele' ? 'ছেলে' : 'মেয়ে'}
        </span>
      </div>
      <p className="mt-3 text-2xl sm:text-3xl leading-relaxed text-stone-900 text-right font-medium" dir="rtl" lang="ar">
        {name.arabic}
      </p>
      {name.source && (
        <p className="mt-2 text-xs text-stone-500">
          <span className="font-semibold text-stone-700">উৎস: </span>
          {name.source}
        </p>
      )}
    </article>
  );
}

function LetterGrid({ gender, onNavigateUrl }: { gender: NameGender; onNavigateUrl: (path: string) => void }) {
  const pages = getLetterPages().filter((p) => p.gender === gender);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={`${genderLabel(gender)} নামের অক্ষর`}>
      {pages.map((p) => (
        <a
          key={p.letterSlug}
          href={`/islamic-names/${gender}/${p.letterSlug}`}
          onClick={(e) => { e.preventDefault(); onNavigateUrl(`/islamic-names/${gender}/${p.letterSlug}`); }}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white border border-stone-300 hover:border-emerald-700 hover:bg-emerald-50 text-emerald-900 font-bold text-lg sm:text-xl flex flex-col items-center justify-center min-h-[44px] transition-colors"
          title={letterPageTitle(gender, p.letter)}
        >
          <span>{p.letter}</span>
          <span className="text-[10px] font-semibold text-stone-500 leading-none">{p.count}টি</span>
        </a>
      ))}
    </div>
  );
}

export default function IslamicNamesPage({ subpath, onNavigateUrl }: IslamicNamesPageProps) {
  const route: NamesRoute = resolveNamesRoute(subpath);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | NameGender>('ALL');

  const hubNames = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    return ISLAMIC_NAMES.filter((n) => {
      if (genderFilter !== 'ALL' && n.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        searchTextMatches(n.nameBn, q) ||
        searchTextMatches(n.meaning, q) ||
        searchTextMatches(n.arabic, q) ||
        (n.source ? searchTextMatches(n.source, q) : false)
      );
    });
  }, [search, genderFilter]);

  const letterNames = useMemo(() => {
    if (!route || route.kind !== 'letter') return [];
    const q = normalizeSearchText(search.trim());
    const names = getNamesByGenderLetter(route.gender, route.letterSlug);
    if (!q) return names;
    return names.filter(
      (n) =>
        searchTextMatches(n.nameBn, q) ||
        searchTextMatches(n.meaning, q) ||
        searchTextMatches(n.arabic, q),
    );
  }, [route, search]);

  const genderNames = useMemo(() => {
    if (!route || route.kind !== 'gender') return [];
    const q = normalizeSearchText(search.trim());
    const names = getNamesByGender(route.gender);
    if (!q) return names;
    return names.filter(
      (n) =>
        searchTextMatches(n.nameBn, q) ||
        searchTextMatches(n.meaning, q) ||
        searchTextMatches(n.arabic, q),
    );
  }, [route, search]);

  useEffect(() => {
    if (!route) return;
    updateSEOMetadata({
      title: namesRouteTitle(route),
      description: namesRouteDescription(route),
      canonicalPath: namesRouteCanonicalPath(route),
      breadcrumbs:
        route.kind === 'hub'
          ? [
              { name: 'হোম', url: '/' },
              { name: 'ইসলামিক নাম', url: '/islamic-names' },
            ]
          : route.kind === 'gender'
            ? [
                { name: 'হোম', url: '/' },
                { name: 'ইসলামিক নাম', url: '/islamic-names' },
                { name: `${genderLabel(route.gender)} ইসলামিক নাম`, url: namesRouteCanonicalPath(route) },
              ]
            : [
                { name: 'হোম', url: '/' },
                { name: 'ইসলামিক নাম', url: '/islamic-names' },
                { name: `${genderLabel(route.gender)} ইসলামিক নাম`, url: `/islamic-names/${route.gender}` },
                { name: letterPageTitle(route.gender, route.letter), url: namesRouteCanonicalPath(route) },
              ],
    });
  }, [route]);

  if (!route) return null; // App.tsx turns an invalid route into the 404 view.

  const boysCount = getNamesByGender('chele').length;
  const girlsCount = getNamesByGender('meye').length;

  // ---- Shared header ----
  const header = (eyebrow: string, title: string, intro: string) => (
    <div className="bg-emerald-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
          <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
          <span className="mx-2">/</span>
          {route.kind === 'hub' ? (
            <span>ইসলামিক নাম</span>
          ) : (
            <>
              <a href="/islamic-names" onClick={(e) => { e.preventDefault(); onNavigateUrl('/islamic-names'); }} className="hover:underline">ইসলামিক নাম</a>
              {route.kind === 'gender' ? (
                <>
                  <span className="mx-2">/</span>
                  <span>{genderLabel(route.gender)} ইসলামিক নাম</span>
                </>
              ) : (
                <>
                  <span className="mx-2">/</span>
                  <a href={`/islamic-names/${route.gender}`} onClick={(e) => { e.preventDefault(); onNavigateUrl(`/islamic-names/${route.gender}`); }} className="hover:underline">{genderLabel(route.gender)} ইসলামিক নাম</a>
                  <span className="mx-2">/</span>
                  <span>{letterPageTitle(route.gender, route.letter)}</span>
                </>
              )}
            </>
          )}
        </nav>
        <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">{eyebrow}</p>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">{title}</h1>
        <p className="mt-2 text-emerald-100/90 text-sm sm:text-base leading-relaxed">{intro}</p>
        <div className="mt-5 max-w-lg">
          <label htmlFor="names-search" className="block text-xs text-emerald-200 mb-1">নাম খুঁজুন</label>
          <input
            id="names-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="যেমন: মুহাম্মদ, ফাতিমা, আলো, সৌভাগ্য…"
            className="w-full rounded-lg bg-white text-emerald-950 px-3 py-2.5 text-sm font-semibold border border-emerald-200 focus:outline-none focus:ring-2 focus:ring-amber-400 min-h-[44px]"
          />
        </div>
      </div>
    </div>
  );

  const emptyState = (
    <p className="bg-white border border-stone-200 rounded-2xl p-6 text-center text-sm text-stone-600">
      আপনার খোঁজা নামটি পাওয়া যায়নি। অন্য শব্দ লিখে দেখুন — নাম বা অর্থ দিয়ে খুঁজতে পারেন।
    </p>
  );

  const cards = (names: IslamicName[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {names.map((n) => (
        <NameCard key={n.slug} name={n} />
      ))}
    </div>
  );

  // ---- Letter page ----
  if (route.kind === 'letter') {
    return (
      <div className="font-bengali bg-stone-50 min-h-screen">
        {header(
          `ইসলামিক নাম • ${letterNames.length}টি নাম`,
          letterPageTitle(route.gender, route.letter),
          `${route.letter} দিয়ে ${genderLabel(route.gender)} ${letterNames.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ।`,
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-emerald-950 mb-2">{genderLabel(route.gender)} নামের অন্য অক্ষর</h2>
            <LetterGrid gender={route.gender} onNavigateUrl={onNavigateUrl} />
          </div>
          {letterNames.length === 0 ? emptyState : cards(letterNames)}
          <div className="flex flex-wrap gap-3">
            <a
              href={`/islamic-names/${route.gender}`}
              onClick={(e) => { e.preventDefault(); onNavigateUrl(`/islamic-names/${route.gender}`); }}
              className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
            >
              ← {genderLabel(route.gender)} সব নাম দেখুন
            </a>
            <a
              href="/islamic-names"
              onClick={(e) => { e.preventDefault(); onNavigateUrl('/islamic-names'); }}
              className="bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900 text-sm font-semibold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
            >
              সব ইসলামিক নাম
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ---- Gender page ----
  if (route.kind === 'gender') {
    return (
      <div className="font-bengali bg-stone-50 min-h-screen">
        {header(
          `ইসলামিক নাম • ${genderNames.length}টি নাম`,
          `${genderLabel(route.gender)} ইসলামিক নাম`,
          `${genderLabel(route.gender)} ${genderNames.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ। অক্ষর বেছে নিন, অথবা উপরে খুঁজুন।`,
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-emerald-950 mb-2">অক্ষর দিয়ে খুঁজুন</h2>
            <LetterGrid gender={route.gender} onNavigateUrl={onNavigateUrl} />
          </div>
          {genderNames.length === 0 ? emptyState : cards(genderNames)}
          <div className="flex flex-wrap gap-3">
            <a
              href="/islamic-names"
              onClick={(e) => { e.preventDefault(); onNavigateUrl('/islamic-names'); }}
              className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
            >
              ← সব ইসলামিক নাম
            </a>
            <a
              href={`/islamic-names/${route.gender === 'chele' ? 'meye' : 'chele'}`}
              onClick={(e) => { e.preventDefault(); onNavigateUrl(`/islamic-names/${route.gender === 'chele' ? 'meye' : 'chele'}`); }}
              className="bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900 text-sm font-semibold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center"
            >
              {route.gender === 'chele' ? 'মেয়েদের নাম দেখুন' : 'ছেলেদের নাম দেখুন'}
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ---- Hub page ----
  return (
    <div className="font-bengali bg-stone-50 min-h-screen">
      {header(
        `ইসলামিক নাম • ${ISLAMIC_NAMES.length}টি যাচাই করা নাম (${boysCount} ছেলে + ${girlsCount} মেয়ে)`,
        'ইসলামিক নাম',
        `ছেলে ও মেয়েদের ${ISLAMIC_NAMES.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ। ছেলে/মেয়ে বেছে নিন, অক্ষর ধরে ব্রাউজ করুন, অথবা নাম বা অর্থ লিখে খুঁজুন।`,
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Gender filter */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="ছেলে / মেয়ে">
          {(
            [
              ['ALL', `সবগুলো (${ISLAMIC_NAMES.length})`],
              ['chele', `ছেলেদের নাম (${boysCount})`],
              ['meye', `মেয়েদের নাম (${girlsCount})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setGenderFilter(value)}
              className={`px-4 py-2.5 rounded-full text-sm font-bold min-h-[44px] ${genderFilter === value ? 'bg-emerald-800 text-white' : 'bg-white border border-stone-300 text-emerald-900 hover:border-emerald-700'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Browse by letter */}
        <section>
          <h2 className="text-lg font-bold text-emerald-950 mb-1">অক্ষর দিয়ে খুঁজুন</h2>
          <p className="text-sm text-stone-600 mb-3">ছেলেদের নামের অক্ষরে ক্লিক করলে সেই অক্ষরের ছেলেদের নামের পাতা খুলবে — যেমন “অ দিয়ে ছেলেদের ইসলামিক নাম”।</p>
          <h3 className="text-sm font-bold text-emerald-950 mb-2">ছেলেদের নাম</h3>
          <LetterGrid gender="chele" onNavigateUrl={onNavigateUrl} />
          <h3 className="text-sm font-bold text-emerald-950 mt-5 mb-2">মেয়েদের নাম</h3>
          <LetterGrid gender="meye" onNavigateUrl={onNavigateUrl} />
        </section>

        {/* All names (filtered) */}
        <section>
          <h2 className="text-lg font-bold text-emerald-950 mb-3">
            {genderFilter === 'ALL' ? 'সব নাম' : genderFilter === 'chele' ? 'ছেলেদের নাম' : 'মেয়েদের নাম'}
            <span className="text-sm font-semibold text-stone-500"> ({hubNames.length}টি)</span>
          </h2>
          {hubNames.length === 0 ? emptyState : cards(hubNames)}
        </section>

        {/* Note on verification */}
        <p className="text-xs text-stone-500 leading-relaxed">
          প্রতিটি নামের অর্থ যাচাই করা — কুরআনে উল্লেখিত নাম, নবী ও সাহাবীদের নাম এবং প্রতিষ্ঠিত আরবি নামের অর্থ থেকে নেওয়া। কোনো নামের অর্থ বা আরবি বানান নিশ্চিত না হলে সেই নামটি এখানে রাখা হয়নি; উৎস জানা না থাকলে উৎসের জায়গাটি ফাঁকা রাখা হয়েছে, অনুমান করে লেখা হয়নি।
        </p>
      </div>
    </div>
  );
}
