/**
 * /ramadan-calendar-2027 — full 30-day Sehri/Iftar table for Ramadan 1448.
 * Dhaka default + district selector (64 districts, same localStorage key as
 * the navbar strip/modal). Dates are EXPECTED (moon-sighting dependent):
 * 1 Ramadan 1448 expected Tue 9 Feb 2027; Eid-ul-Fitr expected 10–11 Mar 2027.
 * The 30th row exists for the 30-day case; if Ramadan is 29 days, the last
 * fast is 9 Mar and Eid is 10 Mar.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  PRAYER_DISTRICTS,
  DISTRICT_STORAGE_KEY,
  getDistrict,
  isPrayerDistrictId,
  getDhakaParts,
  getRamadanCalendar2027,
  formatTimeBn,
  formatFastDurationBn,
  RAMADAN_FAQS,
} from '../utils/ramadanTimes';
import { updateSEOMetadata } from '../utils/seo';
import { toBengaliNumerals as toBn } from '../utils/dateUtils';

interface RamadanCalendarPageProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export default function RamadanCalendarPage({ onNavigateUrl }: RamadanCalendarPageProps) {
  const [districtId, setDistrictId] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(DISTRICT_STORAGE_KEY);
      if (saved && isPrayerDistrictId(saved)) return saved;
    } catch {
      // localStorage unavailable — fall through to Dhaka.
    }
    return 'dhaka';
  });

  const district = getDistrict(districtId);
  const rows = useMemo(() => getRamadanCalendar2027(district), [district]);
  const today = getDhakaParts(new Date());

  useEffect(() => {
    const first = rows[0];
    const last = rows[rows.length - 1];
    updateSEOMetadata({
      title: `রমজান ক্যালেন্ডার ২০২৭ ${district.nameBn} | সেহরি ও ইফতারের সময়সূচি`,
      description: `রমজান ২০২৭ (১৪৪৮ হিজরি) — ${district.nameBn} ১ রমজান (৯ ফেব্রুয়ারি) সেহরির শেষ সময় ${formatTimeBn(first.sehriEnd)}, ইফতার ${formatTimeBn(first.iftar)}; শেষ রোজা ১০ মার্চ সেহরি ${formatTimeBn(last.sehriEnd)}, ইফতার ${formatTimeBn(last.iftar)}। চাঁদ দেখা সাপেক্ষে তারিখ বদলাতে পারে।`,
      canonicalPath: '/ramadan-calendar-2027',
      breadcrumbs: [
        { name: 'হোম', url: '/' },
        { name: 'রমজান ক্যালেন্ডার ২০২৭', url: '/ramadan-calendar-2027' },
      ],
      // FIX (finisher, 8 Dec 2026): updateSEOMetadata expects
      // { question, answer } — RAMADAN_FAQS is { q, a }, so map it.
      faq: RAMADAN_FAQS.map((f) => ({ question: f.q, answer: f.a })),
    });
  }, [district.nameBn, rows]);

  const handleDistrictChange = (id: string) => {
    setDistrictId(id);
    try {
      window.localStorage.setItem(DISTRICT_STORAGE_KEY, id);
    } catch {
      // ignore
    }
  };

  const isToday = (r: { y: number; m: number; d: number }) =>
    r.y === today.y && r.m === today.m && r.d === today.d;

  return (
    <div className="font-bengali bg-stone-50 min-h-screen">
      {/* Header band */}
      <div className="bg-emerald-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
            <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
            <span className="mx-2">/</span>
            <span>রমজান ক্যালেন্ডার ২০২৭</span>
          </nav>
          <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">রমজান ১৪৪৮ হিজরি • সেহরি ও ইফতার</p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">
            রমজান ক্যালেন্ডার ২০২৭ — {district.nameBn}
          </h1>
          <p className="mt-2 text-emerald-100/90 text-sm sm:text-base">
            ১ রমজান (সম্ভাব্য) মঙ্গলবার ৯ ফেব্রুয়ারি ২০২৭ — ৩০ রমজান (সম্ভাব্য) বুধবার ১০ মার্চ ২০২৭
          </p>
          <div className="mt-5 max-w-sm">
            <label htmlFor="ramadan-district" className="block text-xs text-emerald-200 mb-1">জেলা বদলান</label>
            <select
              id="ramadan-district"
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
        {/* Moon-sighting note */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 text-sm leading-relaxed text-stone-700">
          <h2 className="font-bold text-emerald-950 mb-1">গুরুত্বপূর্ণ নোট — চাঁদ দেখা সাপেক্ষে</h2>
          <p>
            এই ক্যালেন্ডারের তারিখ <strong>সম্ভাব্য</strong>: ১ রমজান ১৪৪৮ সম্ভাব্য মঙ্গলবার ৯ ফেব্রুয়ারি ২০২৭;
            প্রথম তারাবিহ সোমবার ৮ ফেব্রুয়ারি সন্ধ্যায়। চূড়ান্ত ঘোষণা দেবে জাতীয় চাঁদ দেখা কমিটি ও
            ইসলামিক ফাউন্ডেশন — চাঁদ দেখা সাপেক্ষে প্রতিটি রোজা এক দিন এদিক-সেদিক হতে পারে।
            রমজান ২৯ দিন হলে শেষ রোজা ৯ মার্চ, ঈদুল ফিতর ১০ মার্চ; ৩০ দিন হলে শেষ রোজা ১০ মার্চ, ঈদ ১১ মার্চ।
            আন্তর্জাতিক (উম্মুল কুরা) ক্যালেন্ডারে ১ রমজান ৮ ফেব্রুয়ারি দেখাতে পারে — বাংলাদেশে চাঁদ দেখার
            ঘোষণাই চূড়ান্ত।
          </p>
        </div>

        {/* Calendar table */}
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <h2 className="px-4 sm:px-5 pt-4 pb-2 text-lg font-bold text-emerald-950">
            ৩০ দিনের সেহরি-ইফতার — {district.nameBn}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="bg-emerald-950 text-white text-left">
                  <th className="px-4 py-3 font-bold">রোজা</th>
                  <th className="px-4 py-3 font-bold">তারিখ</th>
                  <th className="px-4 py-3 font-bold">সেহরির শেষ সময়</th>
                  <th className="px-4 py-3 font-bold">ইফতারের সময়</th>
                  <th className="px-4 py-3 font-bold">রোজার সময়কাল</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.rozaNo}
                    className={isToday(r) ? 'bg-amber-50 font-bold' : r.rozaNo % 2 === 0 ? 'bg-stone-50' : 'bg-white'}
                  >
                    <td className="px-4 py-2.5 text-emerald-950">
                      {toBn(String(r.rozaNo))}
                      {isToday(r) && <span className="ml-2 text-[11px] bg-amber-400 text-emerald-950 px-2 py-0.5 rounded-full">আজ</span>}
                    </td>
                    <td className="px-4 py-2.5 text-stone-700">{r.dateLabelBn}</td>
                    <td className="px-4 py-2.5 tabular-nums text-emerald-950">{formatTimeBn(r.sehriEnd)}</td>
                    <td className="px-4 py-2.5 tabular-nums text-emerald-950">{formatTimeBn(r.iftar)}</td>
                    <td className="px-4 py-2.5 text-stone-700">{formatFastDurationBn(r.fastMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
            এই ক্যালেন্ডার ইসলামিক ফাউন্ডেশনের অফিসিয়াল চার্ট নয়।
          </p>
        </div>

        {/* Links */}
        <div className="flex flex-wrap gap-3">
          <a
            href="/namaz-somoy"
            onClick={(e) => { e.preventDefault(); onNavigateUrl('/namaz-somoy'); }}
            className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2.5 rounded-full"
          >
            আজকের নামাজের সময় দেখুন →
          </a>
        </div>

        {/* FAQ */}
        <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
          <h2 className="text-lg font-bold text-emerald-950 mb-3">সচরাচর জিজ্ঞাসা</h2>
          <div className="space-y-4">
            {RAMADAN_FAQS.map((f) => (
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
