/**
 * Homepage card — today's Sehri/Iftar + live waqt countdown.
 * Placed FIRST on the homepage (owner's order 8 Dec 2026), before the hero.
 * District comes from the same localStorage key the navbar strip/modal use
 * (ikl_selected_district_id); it also listens for the strip's
 * 'ikl-district-changed' event so the card updates without a reload when
 * the visitor changes the district in the strip. Visitors can also change
 * the district right in the card (select in the header) — the choice is
 * saved to localStorage and broadcast so the strip/full page stay in sync.
 * The countdown pill counts to the end of the waqt that is running right
 * now ("ফজর শেষ হতে", "এশা শেষ হতে", ...), or to the next prayer's start
 * between waqts; "সেহরির শেষ হতে" only before Fajr, "ইফতার হতে" in
 * Ramadan when Maghrib is next — see getWaqtCountdown in ramadanTimes.
 */
import { useEffect, useMemo, useState, type ChangeEvent, type MouseEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  DISTRICT_STORAGE_KEY,
  PRAYER_DISTRICTS,
  getDistrict,
  isPrayerDistrictId,
  getDhakaParts,
  getDayTimes,
  getWaqtCountdown,
  isExpectedRamadan,
  formatTimeBn,
  formatCountdownBn,
  formatDhakaDateLine,
  RAMADAN_2027,
} from '../utils/ramadanTimes';
import { toBengaliNumerals } from '../utils/dateUtils';

interface PrayerTimesHomeCardProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export default function PrayerTimesHomeCard({ onNavigateUrl }: PrayerTimesHomeCardProps) {
  const [districtId, setDistrictId] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(DISTRICT_STORAGE_KEY);
      if (saved && isPrayerDistrictId(saved)) return saved;
    } catch {
      // localStorage unavailable — fall through to Dhaka.
    }
    return 'dhaka';
  });
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Same-tab district changes (strip selector) reach the card via this event;
  // without it the card would keep showing the old district until a reload.
  useEffect(() => {
    const onDistrictChanged = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (typeof next === 'string' && isPrayerDistrictId(next)) setDistrictId(next);
    };
    window.addEventListener('ikl-district-changed', onDistrictChanged);
    return () => window.removeEventListener('ikl-district-changed', onDistrictChanged);
  }, []);

  // District changed right in the card: save it and broadcast so the strip
  // and the full /namaz-somoy page show the same district without a reload.
  const handleDistrictChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const newId = e.target.value;
    if (!isPrayerDistrictId(newId)) return;
    setDistrictId(newId);
    try {
      window.localStorage.setItem(DISTRICT_STORAGE_KEY, newId);
    } catch {
      // storage not available
    }
    window.dispatchEvent(new CustomEvent('ikl-district-changed', { detail: newId }));
  };

  const district = getDistrict(districtId);
  const parts = useMemo(() => getDhakaParts(now), [now]);
  const times = useMemo(
    () => getDayTimes(district, parts.y, parts.m, parts.d),
    [district, parts.y, parts.m, parts.d],
  );
  const inRamadan = isExpectedRamadan(parts.y, parts.m, parts.d);
  const next = useMemo(() => getWaqtCountdown(times, now, inRamadan), [times, now, inRamadan]);
  const rozaNo = inRamadan
    ? Math.floor((Date.UTC(parts.y, parts.m - 1, parts.d) - Date.UTC(RAMADAN_2027.start.y, RAMADAN_2027.start.m - 1, RAMADAN_2027.start.d)) / 86400000) + 1
    : null;

  // Countdown pill: getWaqtCountdown already returns the right label
  // ("ফজর শেষ হতে", "এশা শেষ হতে", "সেহরির শেষ হতে" only pre-Fajr...).
  const countdownLabel = next.label;

  const go = (path: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigateUrl(path);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-6" aria-label="সেহরি, ইফতার ও নামাজের সময়সূচী">
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-emerald-950 text-white px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold">সেহরি, ইফতার ও নামাজের সময়সূচী</h2>
            <p className="text-xs text-emerald-200/90 mt-0.5 flex flex-wrap items-center gap-x-1">
              <span className="relative inline-flex items-center">
                <select
                  value={districtId}
                  onChange={handleDistrictChange}
                  className="appearance-none bg-transparent text-emerald-100 font-bold pr-4 cursor-pointer focus:outline-none"
                  aria-label="জেলা পরিবর্তন করুন"
                  title="জেলা পরিবর্তন করুন"
                >
                  {PRAYER_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.id} className="text-stone-900">
                      {d.nameBn}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-emerald-200 absolute right-0 pointer-events-none" />
              </span>
              <span>• {formatDhakaDateLine(now)}</span>
              {inRamadan && rozaNo !== null && <span>• আজ {toBengaliNumerals(String(rozaNo))} রমজান (সম্ভাব্য)</span>}
            </p>
          </div>
          <span className="text-[11px] font-semibold bg-amber-400 text-emerald-950 px-2.5 py-1 rounded-full">
            {countdownLabel}: {formatCountdownBn(next.at.getTime() - now.getTime())} বাকি
          </span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-stone-100">
          <div className="px-4 sm:px-6 py-4 text-center">
            <p className="text-xs font-semibold text-stone-500">সেহরির শেষ সময়</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums">{formatTimeBn(times.sehriEnd)}</p>
            <p className="text-[11px] text-stone-500 mt-0.5">ফজর শুরু</p>
          </div>
          <div className="px-4 sm:px-6 py-4 text-center">
            <p className="text-xs font-semibold text-stone-500">ইফতারের সময়</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums">{formatTimeBn(times.iftar)}</p>
            <p className="text-[11px] text-stone-500 mt-0.5">মাগরিব — সূর্যাস্ত</p>
          </div>
        </div>
        <div className="border-t border-stone-100 px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3">
          <a
            href="/namaz-somoy"
            onClick={go('/namaz-somoy')}
            className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-4 py-2 rounded-full"
          >
            সব ওয়াক্ত দেখুন →
          </a>
          <a
            href="/ramadan-calendar-2027"
            onClick={go('/ramadan-calendar-2027')}
            className="text-emerald-800 hover:text-emerald-950 text-sm font-bold underline underline-offset-2"
          >
            রমজান ক্যালেন্ডার ২০২৭
          </a>
          <span className="ml-auto text-[11px] text-stone-400">হানাফী মাযহাব • ফজর ১৮° • এশিয়া/ঢাকা</span>
        </div>
      </div>
    </section>
  );
}
