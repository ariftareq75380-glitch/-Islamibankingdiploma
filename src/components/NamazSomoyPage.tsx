/**
 * /namaz-somoy — today's 5 waqts + Sehri end + Iftar.
 * Dhaka default; district selector (64 districts, persisted in localStorage
 * under the same key the navbar strip/modal use: ikl_selected_district_id).
 * City pages (/namaz-somoy/:district) are thin wrappers: same component with
 * initialDistrictId preset — one page per district, titled
 * "<জেলা> জেলার নামাজের সময়, সেহরি ও ইফতারের সময়". Works year-round,
 * not only in Ramadan.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  PRAYER_DISTRICTS,
  DISTRICT_STORAGE_KEY,
  getDistrict,
  isPrayerDistrictId,
  getDhakaParts,
  getDayTimes,
  getNextWaqt,
  getWaqtCountdown,
  isExpectedRamadan,
  formatTimeBn,
  formatCountdownBn,
  formatDhakaDateLine,
  PRAYER_FAQS,
  RAMADAN_2027,
} from '../utils/ramadanTimes';
import { updateSEOMetadata } from '../utils/seo';
import { toBengaliNumerals } from '../utils/dateUtils';

interface NamazSomoyPageProps {
  lang: 'bn' | 'en';
  initialDistrictId?: string | null;
  onNavigateUrl: (path: string) => void;
}

export default function NamazSomoyPage({ initialDistrictId, onNavigateUrl }: NamazSomoyPageProps) {
  const [districtId, setDistrictId] = useState<string>(() => {
    if (initialDistrictId && isPrayerDistrictId(initialDistrictId)) return initialDistrictId;
    try {
      const saved = window.localStorage.getItem(DISTRICT_STORAGE_KEY);
      if (saved && isPrayerDistrictId(saved)) return saved;
    } catch {
      // localStorage unavailable — fall through to Dhaka.
    }
    return 'dhaka';
  });
  const [now, setNow] = useState(() => new Date());

  // City-page navigation (dhaka → sylhet) presets the district.
  useEffect(() => {
    if (initialDistrictId && isPrayerDistrictId(initialDistrictId)) {
      setDistrictId(initialDistrictId);
    }
  }, [initialDistrictId]);

  // Live countdown — ticks every second.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const district = getDistrict(districtId);
  const parts = useMemo(() => getDhakaParts(now), [now]);
  const times = useMemo(
    () => getDayTimes(district, parts.y, parts.m, parts.d),
    [district, parts.y, parts.m, parts.d],
  );
  const next = useMemo(() => getNextWaqt(times, now), [times, now]);
  const inRamadan = isExpectedRamadan(parts.y, parts.m, parts.d);
  const rozaNo = inRamadan
    ? Math.floor((Date.UTC(parts.y, parts.m - 1, parts.d) - Date.UTC(RAMADAN_2027.start.y, RAMADAN_2027.start.m - 1, RAMADAN_2027.start.d)) / 86400000) + 1
    : null;

  const isCityPage = !!initialDistrictId && isPrayerDistrictId(initialDistrictId);
  const pageTitle = isCityPage
    ? `${district.nameBn} জেলার নামাজের সময়, সেহরি ও ইফতারের সময়`
    : `আজকের নামাজের সময় ${district.nameBn} | সেহরি ও ইফতারের সময়`;
  const canonicalPath = initialDistrictId && isPrayerDistrictId(initialDistrictId)
    ? `/namaz-somoy/${district.id}`
    : '/namaz-somoy';
  // Date line for the SEO description — from the Dhaka calendar parts, not
  // from `now`, so the effect below runs only when the day changes.
  const seoDateLine = useMemo(
    () => formatDhakaDateLine(new Date(parts.y, parts.m - 1, parts.d, 12, 0, 0)),
    [parts.y, parts.m, parts.d],
  );

  useEffect(() => {
    updateSEOMetadata({
      title: pageTitle,
      description: `আজ ${seoDateLine} ${district.nameBn} — ফজর ${formatTimeBn(times.fajr)}, সেহরির শেষ সময় ${formatTimeBn(times.sehriEnd)}, ইফতার ${formatTimeBn(times.iftar)}। হানাফী মাযহাব, ফজর ১৮°।`,
      canonicalPath,
      breadcrumbs: [
        { name: 'হোম', url: '/' },
        { name: 'নামাজের সময়', url: '/namaz-somoy' },
      ],
      // FIX (finisher, 8 Dec 2026): updateSEOMetadata expects
      // { question, answer } — PRAYER_FAQS is { q, a }, so map it.
      faq: PRAYER_FAQS.map((f) => ({ question: f.q, answer: f.a })),
    });
  }, [pageTitle, canonicalPath, district.nameBn, times, seoDateLine]);

  const handleDistrictChange = (id: string) => {
    setDistrictId(id);
    try {
      window.localStorage.setItem(DISTRICT_STORAGE_KEY, id);
    } catch {
      // ignore
    }
  };

  // Countdown pill counts to the end of the running waqt (getWaqtCountdown);
  // `next` (getNextWaqt) is still used for the "পরের ওয়াক্ত" line below.
  const countdown = useMemo(() => getWaqtCountdown(times, now, inRamadan), [times, now, inRamadan]);
  const countdownLabel = countdown.label;

  const waqts = [
    { label: 'ফজর', time: times.fajr, note: 'সেহরির শেষ সময়' },
    { label: 'যোহর', time: times.dhuhr, note: '' },
    { label: 'আসর (হানাফী)', time: times.asr, note: '' },
    { label: 'মাগরিব', time: times.maghrib, note: 'ইফতারের সময়' },
    { label: 'এশা', time: times.isha, note: '' },
    { label: 'সূর্যোদয়', time: times.sunrise, note: '' },
  ];

  return (
    <div className="font-bengali bg-stone-50 min-h-screen">
      {/* Header band */}
      <div className="bg-emerald-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
            <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
            <span className="mx-2">/</span>
            <span>নামাজের সময়</span>
          </nav>
          <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">নামাজের সময় • সেহরি • ইফতার</p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">
            {isCityPage ? `${district.nameBn} জেলার নামাজের সময়` : `আজকের নামাজের সময় ${district.nameBn}`}
          </h1>
          <p className="mt-2 text-emerald-100/90 text-sm sm:text-base">{formatDhakaDateLine(now)}</p>
          {inRamadan && rozaNo !== null && (
            <p className="mt-2 inline-block bg-amber-400 text-emerald-950 text-xs sm:text-sm font-bold px-3 py-1 rounded-full">
              আজ {toBengaliNumerals(String(rozaNo))} রমজান (সম্ভাব্য) • ১৪৪৮ হিজরি
            </p>
          )}
          <div className="mt-5 max-w-sm">
            <label htmlFor="prayer-district" className="block text-xs text-emerald-200 mb-1">জেলা বদলান</label>
            <select
              id="prayer-district"
              value={district.id}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="w-full rounded-lg bg-white text-emerald-950 px-3 py-2.5 text-sm font-semibold border border-emerald-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              {PRAYER_DISTRICTS.map((d) => (
                <option key={d.id} value={d.id}>{d.nameBn} ({d.divisionBn})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Live countdown */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 text-center">
          <p className="text-xs sm:text-sm text-amber-800 font-semibold">
            {countdownLabel} • পরের ওয়াক্ত: {next.labelBn} ({formatTimeBn(next.at)})
          </p>
          <p className="mt-1 text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums">
            {formatCountdownBn(countdown.at.getTime() - now.getTime())} বাকি
          </p>
        </div>

        {/* Sehri / Iftar highlight */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-emerald-800 text-white rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-semibold tracking-wide text-emerald-200">সেহরির শেষ সময়</p>
            <p className="mt-1 text-3xl sm:text-4xl font-bold tabular-nums">{formatTimeBn(times.sehriEnd)}</p>
            <p className="mt-1 text-sm text-emerald-100/90">ফজর শুরু — সেহরি এর আগেই শেষ করুন</p>
          </div>
          <div className="bg-amber-500 text-emerald-950 rounded-2xl p-5 sm:p-6">
            <p className="text-xs font-semibold tracking-wide text-emerald-900/70">ইফতারের সময়</p>
            <p className="mt-1 text-3xl sm:text-4xl font-bold tabular-nums">{formatTimeBn(times.iftar)}</p>
            <p className="mt-1 text-sm text-emerald-900/80">মাগরিব — সূর্যাস্তের সঙ্গে সঙ্গে</p>
          </div>
        </div>

        {/* Five waqts */}
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <h2 className="px-4 sm:px-5 pt-4 pb-2 text-lg font-bold text-emerald-950">আজকের ওয়াক্তসমূহ — {district.nameBn}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-x divide-y divide-stone-100">
            {waqts.map((w) => (
              <div key={w.label} className="px-4 py-4 text-center">
                <p className="text-xs font-semibold text-stone-500">{w.label}</p>
                <p className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{formatTimeBn(w.time)}</p>
                {w.note && <p className="mt-0.5 text-[11px] text-amber-700 font-semibold">{w.note}</p>}
              </div>
            ))}
          </div>
        </div>

        {/* Method + disclaimer */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 text-sm leading-relaxed text-stone-700">
          <h2 className="font-bold text-emerald-950 mb-1">হিসাবের পদ্ধতি ও সতর্কতা</h2>
          <p>
            এই সময়সূচি গণনাভিত্তিক: ফজর ও এশা ১৮ ডিগ্রি (কারাচি পদ্ধতি), আসর হানাফী মাযহাব অনুযায়ী,
            সময় অঞ্চল এশিয়া/ঢাকা। সেহরির শেষ সময় = ফজর শুরু; ইফতার = মাগরিব (সূর্যাস্ত)।
            ইসলামিক ফাউন্ডেশন বাংলাদেশের প্রকাশিত সময়সূচিতে সামান্য সতর্কতামূলক ব্যবধান রাখা হয়।
            চূড়ান্ত হিসাবে নিজ এলাকার মসজিদ বা ইসলামিক ফাউন্ডেশনের সময়সূচি অনুসরণ করুন —
            এই পেজের সময় ইসলামিক ফাউন্ডেশনের অফিসিয়াল চার্ট নয়।
          </p>
        </div>

        {/* Links */}
        <div className="flex flex-wrap gap-3">
          <a
            href="/ramadan-calendar-2027"
            onClick={(e) => { e.preventDefault(); onNavigateUrl('/ramadan-calendar-2027'); }}
            className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full"
          >
            রমজান ক্যালেন্ডার ২০২৭ দেখুন →
          </a>
        </div>

        {/* All 64 districts — grouped by division */}
        <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
          <h2 className="text-lg font-bold text-emerald-950">বাংলাদেশের সব জেলার নামাজের সময়</h2>
          <p className="mt-1 text-sm text-stone-600">আপনার জেলায় ক্লিক করুন — সেহরি, ইফতার ও পাঁচ ওয়াক্তের সময় দেখুন।</p>
          {[...new Set(PRAYER_DISTRICTS.map((d) => d.divisionBn))].map((div) => (
            <div key={div} className="mt-4">
              <h3 className="text-sm font-bold text-emerald-800 mb-2">{div} বিভাগ</h3>
              <div className="flex flex-wrap gap-2">
                {PRAYER_DISTRICTS.filter((d) => d.divisionBn === div).map((d) => (
                  <a
                    key={d.id}
                    href={`/namaz-somoy/${d.id}`}
                    onClick={(e) => { e.preventDefault(); onNavigateUrl(`/namaz-somoy/${d.id}`); }}
                    aria-current={d.id === district.id ? 'page' : undefined}
                    className={
                      d.id === district.id
                        ? 'bg-emerald-800 text-white text-sm font-bold px-3 py-1.5 rounded-full'
                        : 'bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900 text-sm font-semibold px-3 py-1.5 rounded-full'
                    }
                  >
                    {d.nameBn}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* FAQ */}
        <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
          <h2 className="text-lg font-bold text-emerald-950 mb-3">সচরাচর জিজ্ঞাসা</h2>
          <div className="space-y-4">
            {PRAYER_FAQS.map((f) => (
              <div key={f.q}>
                <h3 className="font-bold text-stone-900 text-sm sm:text-base">{f.q}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
