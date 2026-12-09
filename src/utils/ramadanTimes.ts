/**
 * Sehri / Iftar + daily prayer times for Bangladesh.
 *
 * METHOD (matches the Islamic Foundation Bangladesh 18° Fajr standard):
 * - `adhan` package, CalculationMethod.Karachi() — Fajr 18°, Isha 18°
 * - Madhab.Hanafi for Asr
 * - Timezone Asia/Dhaka
 * - Sehri end = Fajr start; Iftar = Maghrib (sunset)
 * - NO extra minute buffers are added here. The Islamic Foundation's
 *   published chart builds in a small precautionary margin, so the pages
 *   tell readers to follow their local mosque / IFB timetable as final.
 *   Never present these computed times as the official IFB chart.
 *
 * VALIDATION ANCHORS — computed Dhaka 2027-02-09 must be Sehri 05:19,
 * Iftar 17:50 (±2 min). Same day: Sylhet 05:14 / 17:42, Chattogram
 * 05:12 / 17:46, Khulna 05:21 / 17:54, Rangpur 05:25 / 17:52.
 * (Ground truth: UrduPoint Fiqa Hanafi 18°/18° tables + Wego IFB 18° note,
 * cross-checked 8 Dec 2026. Run `node scripts/validate-ramadan-times.mjs`
 * after `npm install` — it exits non-zero if any anchor fails.)
 *
 * Server twin: server-data/ramadanTimes.js (plain JS) — keep the two in sync:
 * same districts, same method, same Ramadan dates, same FAQs.
 *
 * DISTRICTS (64, all of Bangladesh, 9 Dec 2026): the original 16 entries
 * keep their coordinates byte-identical (live times must not change); the
 * 31 districts already in src/utils/prayerTimes.ts reuse those coordinates
 * verbatim (strip/modal and pages agree); the remaining 17 (Madaripur,
 * Rajbari, Shariatpur, Bandarban, Khagrachari, Lakshmipur, Joypurhat,
 * Natore, Jhenaidah, Magura, Meherpur, Narail, Barguna, Jhalokati,
 * Lalmonirhat, Nilphamari, Thakurgaon) come from BDAPIs
 * (bdapis.com/api/v1.2/districts — govt-data/Wikipedia gazetteer).
 */
import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan';
import { toBengaliNumerals, getTriDate } from './dateUtils';

export const TIMEZONE = 'Asia/Dhaka';
export const DISTRICT_STORAGE_KEY = 'ikl_selected_district_id';

export interface PrayerDistrict {
  id: string;
  nameEn: string;
  nameBn: string;
  divisionBn: string;
  lat: number;
  lng: number;
}

export const PRAYER_DISTRICTS: PrayerDistrict[] = [
  // Dhaka Division
  { id: 'dhaka', nameEn: 'Dhaka', nameBn: 'ঢাকা', divisionBn: 'ঢাকা', lat: 23.81, lng: 90.41 },
  { id: 'gazipur', nameEn: 'Gazipur', nameBn: 'গাজীপুর', divisionBn: 'ঢাকা', lat: 24.0, lng: 90.42 },
  { id: 'narayanganj', nameEn: 'Narayanganj', nameBn: 'নারায়ণগঞ্জ', divisionBn: 'ঢাকা', lat: 23.62, lng: 90.5 },
  { id: 'tangail', nameEn: 'Tangail', nameBn: 'টাঙ্গাইল', divisionBn: 'ঢাকা', lat: 24.2513, lng: 89.9167 },
  { id: 'faridpur', nameEn: 'Faridpur', nameBn: 'ফরিদপুর', divisionBn: 'ঢাকা', lat: 23.6071, lng: 89.8429 },
  { id: 'narsingdi', nameEn: 'Narsingdi', nameBn: 'নরসিংদী', divisionBn: 'ঢাকা', lat: 23.9322, lng: 90.7154 },
  { id: 'manikganj', nameEn: 'Manikganj', nameBn: 'মানিকগঞ্জ', divisionBn: 'ঢাকা', lat: 23.8644, lng: 90.0047 },
  { id: 'munshiganj', nameEn: 'Munshiganj', nameBn: 'মুন্সীগঞ্জ', divisionBn: 'ঢাকা', lat: 23.5422, lng: 90.5305 },
  { id: 'kishoreganj', nameEn: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ', divisionBn: 'ঢাকা', lat: 24.4449, lng: 90.7766 },
  { id: 'gopalganj', nameEn: 'Gopalganj', nameBn: 'গোপালগঞ্জ', divisionBn: 'ঢাকা', lat: 23.0051, lng: 89.8266 },
  { id: 'madaripur', nameEn: 'Madaripur', nameBn: 'মাদারীপুর', divisionBn: 'ঢাকা', lat: 23.2393, lng: 90.187 },
  { id: 'rajbari', nameEn: 'Rajbari', nameBn: 'রাজবাড়ী', divisionBn: 'ঢাকা', lat: 23.7151, lng: 89.5875 },
  { id: 'shariatpur', nameEn: 'Shariatpur', nameBn: 'শরিয়তপুর', divisionBn: 'ঢাকা', lat: 23.2423, lng: 90.4348 },
  // Chattogram Division
  { id: 'chattogram', nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম', divisionBn: 'চট্টগ্রাম', lat: 22.35, lng: 91.83 },
  { id: 'cumilla', nameEn: 'Cumilla', nameBn: 'কুমিল্লা', divisionBn: 'চট্টগ্রাম', lat: 23.46, lng: 91.18 },
  { id: 'coxsbazar', nameEn: 'Cox\'s Bazar', nameBn: 'কক্সবাজার', divisionBn: 'চট্টগ্রাম', lat: 21.44, lng: 92.0 },
  { id: 'feni', nameEn: 'Feni', nameBn: 'ফেনী', divisionBn: 'চট্টগ্রাম', lat: 23.0186, lng: 91.3966 },
  { id: 'brahmanbaria', nameEn: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', divisionBn: 'চট্টগ্রাম', lat: 23.9571, lng: 91.1119 },
  { id: 'noakhali', nameEn: 'Noakhali', nameBn: 'নোয়াখালী', divisionBn: 'চট্টগ্রাম', lat: 22.87, lng: 91.1 },
  { id: 'chandpur', nameEn: 'Chandpur', nameBn: 'চাঁদপুর', divisionBn: 'চট্টগ্রাম', lat: 23.2333, lng: 90.6667 },
  { id: 'rangamati', nameEn: 'Rangamati', nameBn: 'রাঙ্গামাটি', divisionBn: 'চট্টগ্রাম', lat: 22.6533, lng: 92.1753 },
  { id: 'bandarban', nameEn: 'Bandarban', nameBn: 'বান্দরবান', divisionBn: 'চট্টগ্রাম', lat: 21.8311, lng: 92.3686 },
  { id: 'khagrachari', nameEn: 'Khagrachari', nameBn: 'খাগড়াছড়ি', divisionBn: 'চট্টগ্রাম', lat: 23.1322, lng: 91.949 },
  { id: 'lakshmipur', nameEn: 'Lakshmipur', nameBn: 'লক্ষ্মীপুর', divisionBn: 'চট্টগ্রাম', lat: 22.9447, lng: 90.8282 },
  // Sylhet Division
  { id: 'sylhet', nameEn: 'Sylhet', nameBn: 'সিলেট', divisionBn: 'সিলেট', lat: 24.89, lng: 91.87 },
  { id: 'moulvibazar', nameEn: 'Moulvibazar', nameBn: 'মৌলভীবাজার', divisionBn: 'সিলেট', lat: 24.4829, lng: 91.7774 },
  { id: 'habiganj', nameEn: 'Habiganj', nameBn: 'হবিগঞ্জ', divisionBn: 'সিলেট', lat: 24.3749, lng: 91.4155 },
  { id: 'sunamganj', nameEn: 'Sunamganj', nameBn: 'সুনামগঞ্জ', divisionBn: 'সিলেট', lat: 25.0658, lng: 91.395 },
  // Rajshahi Division
  { id: 'rajshahi', nameEn: 'Rajshahi', nameBn: 'রাজশাহী', divisionBn: 'রাজশাহী', lat: 24.37, lng: 88.6 },
  { id: 'bogura', nameEn: 'Bogura', nameBn: 'বগুড়া', divisionBn: 'রাজশাহী', lat: 24.85, lng: 89.37 },
  { id: 'pabna', nameEn: 'Pabna', nameBn: 'পাবনা', divisionBn: 'রাজশাহী', lat: 24.0064, lng: 89.2372 },
  { id: 'sirajganj', nameEn: 'Sirajganj', nameBn: 'সিরাজগঞ্জ', divisionBn: 'রাজশাহী', lat: 24.4534, lng: 89.7008 },
  { id: 'naogaon', nameEn: 'Naogaon', nameBn: 'নওগাঁ', divisionBn: 'রাজশাহী', lat: 24.7936, lng: 88.9318 },
  { id: 'chapai', nameEn: 'Chapainawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ', divisionBn: 'রাজশাহী', lat: 24.5965, lng: 88.2776 },
  { id: 'joypurhat', nameEn: 'Joypurhat', nameBn: 'জয়পুরহাট', divisionBn: 'রাজশাহী', lat: 25.0947, lng: 89.0945 },
  { id: 'natore', nameEn: 'Natore', nameBn: 'নাটোর', divisionBn: 'রাজশাহী', lat: 24.4102, lng: 89.0076 },
  // Khulna Division
  { id: 'khulna', nameEn: 'Khulna', nameBn: 'খুলনা', divisionBn: 'খুলনা', lat: 22.82, lng: 89.55 },
  { id: 'jashore', nameEn: 'Jashore', nameBn: 'যশোর', divisionBn: 'খুলনা', lat: 23.17, lng: 89.22 },
  { id: 'kushtia', nameEn: 'Kushtia', nameBn: 'কুষ্টিয়া', divisionBn: 'খুলনা', lat: 23.9013, lng: 89.1205 },
  { id: 'satkhira', nameEn: 'Satkhira', nameBn: 'সাতক্ষীরা', divisionBn: 'খুলনা', lat: 22.7185, lng: 89.0705 },
  { id: 'bagerhat', nameEn: 'Bagerhat', nameBn: 'বাগেরহাট', divisionBn: 'খুলনা', lat: 22.6516, lng: 89.7859 },
  { id: 'chuadanga', nameEn: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা', divisionBn: 'খুলনা', lat: 23.6402, lng: 88.8418 },
  { id: 'jhenaidah', nameEn: 'Jhenaidah', nameBn: 'ঝিনাইদহ', divisionBn: 'খুলনা', lat: 23.545, lng: 89.1726 },
  { id: 'magura', nameEn: 'Magura', nameBn: 'মাগুরা', divisionBn: 'খুলনা', lat: 23.429, lng: 89.4364 },
  { id: 'meherpur', nameEn: 'Meherpur', nameBn: 'মেহেরপুর', divisionBn: 'খুলনা', lat: 23.8052, lng: 88.6724 },
  { id: 'narail', nameEn: 'Narail', nameBn: 'নড়াইল', divisionBn: 'খুলনা', lat: 23.1163, lng: 89.584 },
  // Barishal Division
  { id: 'barishal', nameEn: 'Barishal', nameBn: 'বরিশাল', divisionBn: 'বরিশাল', lat: 22.7, lng: 90.37 },
  { id: 'patuakhali', nameEn: 'Patuakhali', nameBn: 'পটুয়াখালী', divisionBn: 'বরিশাল', lat: 22.3596, lng: 90.3299 },
  { id: 'bhola', nameEn: 'Bhola', nameBn: 'ভোলা', divisionBn: 'বরিশাল', lat: 22.6859, lng: 90.6482 },
  { id: 'pirojpur', nameEn: 'Pirojpur', nameBn: 'পিরোজপুর', divisionBn: 'বরিশাল', lat: 22.5841, lng: 89.972 },
  { id: 'barguna', nameEn: 'Barguna', nameBn: 'বরগুনা', divisionBn: 'বরিশাল', lat: 22.0953, lng: 90.1121 },
  { id: 'jhalokati', nameEn: 'Jhalokati', nameBn: 'ঝালকাঠি', divisionBn: 'বরিশাল', lat: 22.5721, lng: 90.187 },
  // Rangpur Division
  { id: 'rangpur', nameEn: 'Rangpur', nameBn: 'রংপুর', divisionBn: 'রংপুর', lat: 25.75, lng: 89.25 },
  { id: 'dinajpur', nameEn: 'Dinajpur', nameBn: 'দিনাজপুর', divisionBn: 'রংপুর', lat: 25.63, lng: 88.65 },
  { id: 'gaibandha', nameEn: 'Gaibandha', nameBn: 'গাইবান্ধা', divisionBn: 'রংপুর', lat: 25.3288, lng: 89.5408 },
  { id: 'kurigram', nameEn: 'Kurigram', nameBn: 'কুড়িগ্রাম', divisionBn: 'রংপুর', lat: 25.8054, lng: 89.6362 },
  { id: 'panchagarh', nameEn: 'Panchagarh', nameBn: 'পঞ্চগড়', divisionBn: 'রংপুর', lat: 26.3411, lng: 88.5542 },
  { id: 'lalmonirhat', nameEn: 'Lalmonirhat', nameBn: 'লালমনিরহাট', divisionBn: 'রংপুর', lat: 25.9923, lng: 89.2847 },
  { id: 'nilphamari', nameEn: 'Nilphamari', nameBn: 'নীলফামারী', divisionBn: 'রংপুর', lat: 25.8483, lng: 88.9414 },
  { id: 'thakurgaon', nameEn: 'Thakurgaon', nameBn: 'ঠাকুরগাঁও', divisionBn: 'রংপুর', lat: 26.0418, lng: 88.4283 },
  // Mymensingh Division
  { id: 'mymensingh', nameEn: 'Mymensingh', nameBn: 'ময়মনসিংহ', divisionBn: 'ময়মনসিংহ', lat: 24.75, lng: 90.4 },
  { id: 'jamalpur', nameEn: 'Jamalpur', nameBn: 'জামালপুর', divisionBn: 'ময়মনসিংহ', lat: 24.9375, lng: 89.9378 },
  { id: 'sherpur', nameEn: 'Sherpur', nameBn: 'শেরপুর', divisionBn: 'ময়মনসিংহ', lat: 25.0205, lng: 90.0153 },
  { id: 'netrokona', nameEn: 'Netrokona', nameBn: 'নেত্রকোণা', divisionBn: 'ময়মনসিংহ', lat: 24.8709, lng: 90.7279 },
];

/** Districts with their own city page (/namaz-somoy/:id) + sitemap entry. */
export const CITY_PAGE_DISTRICT_IDS = ['dhaka', 'gazipur', 'narayanganj', 'tangail', 'faridpur', 'narsingdi', 'manikganj', 'munshiganj', 'kishoreganj', 'gopalganj', 'madaripur', 'rajbari', 'shariatpur', 'chattogram', 'cumilla', 'coxsbazar', 'feni', 'brahmanbaria', 'noakhali', 'chandpur', 'rangamati', 'bandarban', 'khagrachari', 'lakshmipur', 'sylhet', 'moulvibazar', 'habiganj', 'sunamganj', 'rajshahi', 'bogura', 'pabna', 'sirajganj', 'naogaon', 'chapai', 'joypurhat', 'natore', 'khulna', 'jashore', 'kushtia', 'satkhira', 'bagerhat', 'chuadanga', 'jhenaidah', 'magura', 'meherpur', 'narail', 'barishal', 'patuakhali', 'bhola', 'pirojpur', 'barguna', 'jhalokati', 'rangpur', 'dinajpur', 'gaibandha', 'kurigram', 'panchagarh', 'lalmonirhat', 'nilphamari', 'thakurgaon', 'mymensingh', 'jamalpur', 'sherpur', 'netrokona'];

export function getDistrict(id: string | null | undefined): PrayerDistrict {
  return PRAYER_DISTRICTS.find((d) => d.id === id) ?? PRAYER_DISTRICTS[0];
}

export function isPrayerDistrictId(id: string | null | undefined): boolean {
  return PRAYER_DISTRICTS.some((d) => d.id === id);
}

/** Dhaka calendar parts (year/month/day) for an instant. Never uses the
 *  device's local timezone — the audience is in Bangladesh. */
export function getDhakaParts(now: Date = new Date()): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: get('year'), m: get('month'), d: get('day') };
}

/**
 * The Date to feed adhan for a Dhaka calendar day. Noon UTC is the same
 * calendar day in every timezone the audience uses, and adhan only reads
 * the local Y/M/D of the date — so client (any tz) and server (UTC) agree.
 */
export function adhanDateFor(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export interface DayTimes {
  district: PrayerDistrict;
  y: number;
  m: number;
  d: number;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  /** Sehri end = Fajr start. */
  sehriEnd: Date;
  /** Iftar = Maghrib (sunset). */
  iftar: Date;
}

export function getDayTimes(
  district: PrayerDistrict,
  y: number,
  m: number,
  d: number,
): DayTimes {
  const params = CalculationMethod.Karachi();
  params.madhab = Madhab.Hanafi;
  const pt = new PrayerTimes(
    new Coordinates(district.lat, district.lng),
    adhanDateFor(y, m, d),
    params,
  );
  return {
    district,
    y,
    m,
    d,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
    sehriEnd: pt.fajr,
    iftar: pt.maghrib,
  };
}

/** "05:19 AM" in Asia/Dhaka, as Bengali digits: "০৫:১৯ AM". */
export function formatTimeBn(date: Date): string {
  const s = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return toBengaliNumerals(s);
}

/** "05:19" (24h, Latin digits) — for validation / comparison only. */
export function formatTime24(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** "২ ঘণ্টা ১৪ মিনিট ৩২ সেকেন্ড" — live countdown. */
export function formatCountdownBn(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${toBengaliNumerals(String(h))} ঘণ্টা ${toBengaliNumerals(String(m))} মিনিট ${toBengaliNumerals(String(s))} সেকেন্ড`;
  if (m > 0) return `${toBengaliNumerals(String(m))} মিনিট ${toBengaliNumerals(String(s))} সেকেন্ড`;
  return `${toBengaliNumerals(String(s))} সেকেন্ড`;
}

/** "১২ ঘণ্টা ৩১ মিনিট" — fast duration from minutes. */
export function formatFastDurationBn(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${toBengaliNumerals(String(h))} ঘণ্টা ${toBengaliNumerals(String(m))} মিনিট`;
}

export interface NextWaqt {
  key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  labelBn: string;
  at: Date;
}

/** The next upcoming waqt after `now` (same day, else tomorrow's Fajr). */
export function getNextWaqt(times: DayTimes, now: Date = new Date()): NextWaqt {
  const order: { key: NextWaqt['key']; labelBn: string; at: Date }[] = [
    { key: 'fajr', labelBn: 'ফজর', at: times.fajr },
    { key: 'dhuhr', labelBn: 'যোহর', at: times.dhuhr },
    { key: 'asr', labelBn: 'আসর', at: times.asr },
    { key: 'maghrib', labelBn: 'মাগরিব', at: times.maghrib },
    { key: 'isha', labelBn: 'এশা', at: times.isha },
  ];
  for (const w of order) {
    if (now.getTime() < w.at.getTime()) return w;
  }
  // After Isha: tomorrow's Fajr.
  const tomorrow = getDayTimes(times.district, times.y, times.m, times.d + 1);
  return { key: 'fajr', labelBn: 'ফজর', at: tomorrow.fajr };
}

export interface WaqtCountdown {
  /** Pill label, e.g. 'ফজর শেষ হতে' — without the trailing ': X বাকি'. */
  label: string;
  /** The instant the countdown runs to. */
  at: Date;
}

/**
 * What the countdown pill should count to at `now`.
 *
 * FIX (9 Dec 2026 — owner's screenshot): the old pill always counted to the
 * NEXT waqt's start, so from Isha until Fajr it showed "সেহরির শেষ হতে
 * ~৯-১০ ঘণ্টা বাকি" at 7pm — technically the time to tomorrow's Fajr, but
 * wrong: at 7pm the running waqt is Isha, not Sehri. Sehri's countdown
 * only belongs in the pre-dawn hours.
 *
 * Rule — count to the end of the waqt that is running right now, or to the
 * start of the next prayer when between waqts:
 * - before Fajr ......... "সেহরির শেষ হতে" (at Fajr — Sehri ends at Fajr)
 * - Fajr waqt ........... "ফজর শেষ হতে" (at sunrise)
 * - sunrise → Dhuhr ..... "যোহর শুরু হতে" (at Dhuhr)
 * - Dhuhr waqt .......... "যোহর শেষ হতে" (at Asr)
 * - Asr waqt ............ "ইফতার হতে" in Ramadan (at Maghrib), else "আসর শেষ হতে"
 * - Maghrib waqt ........ "মাগরিব শেষ হতে" (at Isha)
 * - Isha waqt ........... "এশা শেষ হতে" (at tomorrow's Fajr)
 */
export function getWaqtCountdown(
  times: DayTimes,
  now: Date = new Date(),
  inRamadan: boolean = false,
): WaqtCountdown {
  const t = now.getTime();
  if (t < times.fajr.getTime()) return { label: 'সেহরির শেষ হতে', at: times.fajr };
  if (t < times.sunrise.getTime()) return { label: 'ফজর শেষ হতে', at: times.sunrise };
  if (t < times.dhuhr.getTime()) return { label: 'যোহর শুরু হতে', at: times.dhuhr };
  if (t < times.asr.getTime()) return { label: 'যোহর শেষ হতে', at: times.asr };
  if (t < times.maghrib.getTime()) {
    return inRamadan
      ? { label: 'ইফতার হতে', at: times.maghrib }
      : { label: 'আসর শেষ হতে', at: times.maghrib };
  }
  if (t < times.isha.getTime()) return { label: 'মাগরিব শেষ হতে', at: times.isha };
  const tomorrow = getDayTimes(times.district, times.y, times.m, times.d + 1);
  return { label: 'এশা শেষ হতে', at: tomorrow.fajr };
}

// ---------------------------------------------------------------------------
// Ramadan 2027 (1448) — EXPECTED dates, moon-sighting dependent.
// 1 Ramadan 1448 expected Tue 9 Feb 2027 (first Taraweeh Mon 8 Feb evening).
// Eid-ul-Fitr expected 10–11 Mar 2027. If the moon is sighted a day
// earlier/later, every fast shifts by a day; if Ramadan is 29 days, the
// last fast is 9 Mar and Eid is 10 Mar. The calendar carries 30 rows so
// the 30th row exists for the 30-day case.
// NOTE: Intl `islamic-umalqura` puts 1 Ramadan 1448 on Mon 8 Feb 2027 —
// the Umm al-Qura calendar and the Bangladesh sighting can differ by a
// day. The pages explain this in a footnote; do not "fix" it by hiding it.
// ---------------------------------------------------------------------------
export const RAMADAN_2027 = {
  start: { y: 2027, m: 2, d: 9 },
  end: { y: 2027, m: 3, d: 10 },
  firstTaraweeh: { y: 2027, m: 2, d: 8 },
  eidExpected: '১০–১১ মার্চ ২০২৭',
  days: 30,
} as const;

export function isExpectedRamadan(y: number, m: number, d: number): boolean {
  const t = Date.UTC(y, m - 1, d);
  return (
    t >= Date.UTC(RAMADAN_2027.start.y, RAMADAN_2027.start.m - 1, RAMADAN_2027.start.d) &&
    t <= Date.UTC(RAMADAN_2027.end.y, RAMADAN_2027.end.m - 1, RAMADAN_2027.end.d)
  );
}

export interface RamadanRow {
  rozaNo: number;
  y: number;
  m: number;
  d: number;
  sehriEnd: Date;
  iftar: Date;
  fastMinutes: number;
  /** Gregorian date label, e.g. "৯ ফেব্রুয়ারি ২০২৭, মঙ্গলবার". */
  dateLabelBn: string;
}

const GREGORIAN_MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];
const WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

export function getRamadanCalendar2027(district: PrayerDistrict): RamadanRow[] {
  const rows: RamadanRow[] = [];
  const start = new Date(Date.UTC(2027, 1, 9));
  for (let i = 0; i < 30; i++) {
    const day = new Date(start.getTime() + i * 86400000);
    const y = day.getUTCFullYear();
    const m = day.getUTCMonth() + 1;
    const d = day.getUTCDate();
    const times = getDayTimes(district, y, m, d);
    const fastMinutes = Math.round((times.iftar.getTime() - times.sehriEnd.getTime()) / 60000);
    const weekday = WEEKDAYS_BN[new Date(y, m - 1, d, 12).getDay()];
    rows.push({
      rozaNo: i + 1,
      y,
      m,
      d,
      sehriEnd: times.sehriEnd,
      iftar: times.iftar,
      fastMinutes,
      dateLabelBn: `${toBengaliNumerals(String(d))} ${GREGORIAN_MONTHS_BN[m - 1]} ${toBengaliNumerals(String(y))}, ${weekday}`,
    });
  }
  return rows;
}

/** "মঙ্গলবার, ৯ ফেব্রুয়ারি ২০২৭" for a Dhaka date — via dateUtils tri-date. */
export function formatDhakaDateLine(now: Date = new Date()): string {
  const { y, m, d } = getDhakaParts(now);
  const tri = getTriDate(new Date(y, m - 1, d, 12, 0, 0));
  // FIX (finisher, 8 Dec 2026): getTriDate returns a TriDateInfo object,
  // not a string — returning it would fail tsc and crash React at render.
  return tri.gregorian.formattedBn;
}

// ---------------------------------------------------------------------------
// FAQs — shared wording with the server twin (server-data/ramadanTimes.js) and with
// the FAQPage JSON-LD. Honest answers only; no invented dalil or IFB quote.
// ---------------------------------------------------------------------------
export interface PrayerFaq {
  q: string;
  a: string;
}

export const PRAYER_FAQS: PrayerFaq[] = [
  {
    q: 'আজকের সেহরির শেষ সময় কখন?',
    a: 'সেহরির শেষ সময় হলো ফজরের ওয়াক্ত শুরুর সময়। এই পেজের উপরের টেবিলে আজকের সেহরির শেষ সময় ও ইফতারের সময় জেলাভেদে দেখানো আছে। সেহরির শেষ সময়ের আগেই সেহরি শেষ করা উচিত।',
  },
  {
    q: 'ইফতারের সময় কখন?',
    a: 'ইফতারের সময় মাগরিবের ওয়াক্তে — সূর্যাস্তের সঙ্গে সঙ্গে। এই পেজের টেবিলে আজকের ইফতারের সময় দেখানো আছে।',
  },
  {
    q: 'সেহরির শেষ সময় কীভাবে নির্ধারণ হয়?',
    a: 'ফজরের ওয়াক্ত শুরু হয় যখন সূর্য দিগন্তের ১৮ ডিগ্রি নিচে থাকে — এটাই ইসলামিক ফাউন্ডেশন বাংলাদেশের মানদণ্ড। এই হিসাবেই সেহরির শেষ সময় নির্ধারণ করা হয়। ইসলামিক ফাউন্ডেশনের প্রকাশিত সময়সূচিতে সামান্য সতর্কতামূলক ব্যবধান রাখা হয়, তাই চূড়ান্ত হিসাবে নিজ এলাকার মসজিদ বা ইসলামিক ফাউন্ডেশনের সময়সূচি অনুসরণ করুন।',
  },
  {
    q: 'জেলাভেদে সময় কেন আলাদা?',
    a: 'সূর্যোদয় ও সূর্যাস্তের সময় অক্ষাংশ-দ্রাঘিমাংশ অনুযায়ী বদলায়। তাই ঢাকার সময় চট্টগ্রাম, সিলেট বা খুলনার সময়ের সঙ্গে মিলবে না — প্রতিটি জেলার সময় তার নিজের ভৌগোলিক অবস্থান থেকে হিসাব করা হয়।',
  },
  {
    q: 'রমজান ২০২৭ কবে শুরু?',
    a: '১ রমজান ১৪৪৮ সম্ভাব্য মঙ্গলবার ৯ ফেব্রুয়ারি ২০২৭; প্রথম তারাবিহ সোমবার ৮ ফেব্রুয়ারি সন্ধ্যায়। চূড়ান্ত ঘোষণা দেবে জাতীয় চাঁদ দেখা কমিটি ও ইসলামিক ফাউন্ডেশন — চাঁদ দেখা সাপেক্ষে তারিখ এক দিন এদিক-সেদিক হতে পারে। ঈদুল ফিতর সম্ভাব্য ১০–১১ মার্চ ২০২৭।',
  },
];

export const RAMADAN_FAQS: PrayerFaq[] = [
  {
    q: 'রমজান ২০২৭ কবে শুরু?',
    a: '১ রমজান ১৪৪৮ সম্ভাব্য মঙ্গলবার ৯ ফেব্রুয়ারি ২০২৭; প্রথম তারাবিহ সোমবার ৮ ফেব্রুয়ারি সন্ধ্যায়। চূড়ান্ত ঘোষণা দেবে জাতীয় চাঁদ দেখা কমিটি ও ইসলামিক ফাউন্ডেশন — চাঁদ দেখা সাপেক্ষে তারিখ এক দিন এদিক-সেদিক হতে পারে।',
  },
  {
    q: 'রমজান ২০২৭ কত দিন হবে — ২৯ নাকি ৩০ দিন?',
    a: 'চাঁদ দেখা সাপেক্ষে। ২৯ দিন হলে শেষ রোজা ৯ মার্চ ২০২৭, ঈদুল ফিতর ১০ মার্চ; ৩০ দিন হলে শেষ রোজা ১০ মার্চ, ঈদ ১১ মার্চ। এই ক্যালেন্ডারে ৩০টি রোজার সময় দেওয়া আছে, যাতে ৩০ দিনের ক্ষেত্রেও সময় পাওয়া যায়।',
  },
  {
    q: 'সেহরির শেষ সময় কীভাবে নির্ধারণ হয়?',
    a: 'ফজরের ওয়াক্ত শুরু হয় যখন সূর্য দিগন্তের ১৮ ডিগ্রি নিচে থাকে — এটাই ইসলামিক ফাউন্ডেশন বাংলাদেশের মানদণ্ড। এই হিসাবেই সেহরির শেষ সময় নির্ধারণ করা হয়। ইসলামিক ফাউন্ডেশনের প্রকাশিত সময়সূচিতে সামান্য সতর্কতামূলক ব্যবধান রাখা হয়, তাই চূড়ান্ত হিসাবে নিজ এলাকার মসজিদ বা ইসলামিক ফাউন্ডেশনের সময়সূচি অনুসরণ করুন।',
  },
  {
    q: 'জেলাভেদে সেহরি-ইফতারের সময় কেন আলাদা?',
    a: 'সূর্যোদয় ও সূর্যাস্তের সময় অক্ষাংশ-দ্রাঘিমাংশ অনুযায়ী বদলায়। তাই ঢাকার সময় চট্টগ্রাম, সিলেট বা খুলনার সময়ের সঙ্গে মিলবে না — প্রতিটি জেলার সময় তার নিজের ভৌগোলিক অবস্থান থেকে হিসাব করা হয়।',
  },
  {
    q: 'ইফতারের সময় কখন?',
    a: 'ইফতারের সময় মাগরিবের ওয়াক্তে — সূর্যাস্তের সঙ্গে সঙ্গে। এই ক্যালেন্ডারের প্রতিটি সারিতে সেদিনের ইফতারের সময় দেওয়া আছে।',
  },
];
