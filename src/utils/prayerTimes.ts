/**
 * District-wise Hanafi Prayer Time Engine for Bangladesh.
 * Unified 8 Dec 2026 onto the adhan engine (see calculatePrayerTimes):
 * - Fajr angle: 18.0° / Isha angle: 18.0° (Karachi method, IFB standard)
 * - Asr calculation: Hanafi school
 * - Timezone: Asia/Dhaka
 * - No minute buffers: Sehri end = Fajr start, Iftar = Maghrib (sunset)
 *   — identical to /namaz-somoy and the Ramadan calendar.
 * The Islamic Foundation's published chart builds in a small precautionary
 * margin; these computed times are not the official IFB chart.
 */

import { toBengaliNumerals } from './dateUtils';
import { getDhakaParts, getDayTimes } from './ramadanTimes';

export interface DistrictLocation {
  id: string;
  nameEn: string;
  nameBn: string;
  divisionEn: string;
  divisionBn: string;
  lat: number;
  lng: number;
  dhakaOffsetMin: number; // Official Islamic Foundation minute adjustment relative to Dhaka (+ or -)
}

export const BANGLADESH_DISTRICTS: DistrictLocation[] = [
  // Dhaka Division
  { id: 'dhaka', nameEn: 'Dhaka', nameBn: 'ঢাকা', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.8103, lng: 90.4125, dhakaOffsetMin: 0 },
  { id: 'gazipur', nameEn: 'Gazipur', nameBn: 'গাজীপুর', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 24.0023, lng: 90.4264, dhakaOffsetMin: 0 },
  { id: 'narayanganj', nameEn: 'Narayanganj', nameBn: 'নারায়ণগঞ্জ', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.6238, lng: 90.5000, dhakaOffsetMin: -1 },
  { id: 'tangail', nameEn: 'Tangail', nameBn: 'টাঙ্গাইল', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 24.2513, lng: 89.9167, dhakaOffsetMin: 2 },
  { id: 'faridpur', nameEn: 'Faridpur', nameBn: 'ফরিদপুর', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.6071, lng: 89.8429, dhakaOffsetMin: 2 },
  { id: 'narsingdi', nameEn: 'Narsingdi', nameBn: 'নরসিংদী', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.9322, lng: 90.7154, dhakaOffsetMin: -1 },
  { id: 'manikganj', nameEn: 'Manikganj', nameBn: 'মানিকগঞ্জ', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.8644, lng: 90.0047, dhakaOffsetMin: 1 },
  { id: 'munshiganj', nameEn: 'Munshiganj', nameBn: 'মুন্সীগঞ্জ', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.5422, lng: 90.5305, dhakaOffsetMin: 0 },
  { id: 'kishoreganj', nameEn: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 24.4449, lng: 90.7766, dhakaOffsetMin: -2 },
  { id: 'gopalganj', nameEn: 'Gopalganj', nameBn: 'গোপালগঞ্জ', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.0051, lng: 89.8266, dhakaOffsetMin: 2 },
  { id: 'madaripur', nameEn: 'Madaripur', nameBn: 'মাদারীপুর', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.2393, lng: 90.187, dhakaOffsetMin: 1 },
  { id: 'rajbari', nameEn: 'Rajbari', nameBn: 'রাজবাড়ী', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.7151, lng: 89.5875, dhakaOffsetMin: 3 },
  { id: 'shariatpur', nameEn: 'Shariatpur', nameBn: 'শরিয়তপুর', divisionEn: 'Dhaka', divisionBn: 'ঢাকা', lat: 23.2423, lng: 90.4348, dhakaOffsetMin: 0 },

  // Chattogram Division
  { id: 'chattogram', nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 22.3569, lng: 91.7832, dhakaOffsetMin: -5 },
  { id: 'coxsbazar', nameEn: "Cox's Bazar", nameBn: 'কক্সবাজার', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 21.4272, lng: 92.0058, dhakaOffsetMin: -6 },
  { id: 'cumilla', nameEn: 'Cumilla', nameBn: 'কুমিল্লা', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 23.4607, lng: 91.1809, dhakaOffsetMin: -3 },
  { id: 'feni', nameEn: 'Feni', nameBn: 'ফেনী', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 23.0186, lng: 91.3966, dhakaOffsetMin: -4 },
  { id: 'brahmanbaria', nameEn: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 23.9571, lng: 91.1119, dhakaOffsetMin: -3 },
  { id: 'noakhali', nameEn: 'Noakhali', nameBn: 'নোয়াখালী', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 22.8696, lng: 91.0993, dhakaOffsetMin: -3 },
  { id: 'chandpur', nameEn: 'Chandpur', nameBn: 'চাঁদপুর', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 23.2333, lng: 90.6667, dhakaOffsetMin: -1 },
  { id: 'rangamati', nameEn: 'Rangamati', nameBn: 'রাঙ্গামাটি', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 22.6533, lng: 92.1753, dhakaOffsetMin: -6 },
  { id: 'bandarban', nameEn: 'Bandarban', nameBn: 'বান্দরবান', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 21.8311, lng: 92.3686, dhakaOffsetMin: -8 },
  { id: 'khagrachari', nameEn: 'Khagrachari', nameBn: 'খাগড়াছড়ি', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 23.1322, lng: 91.949, dhakaOffsetMin: -6 },
  { id: 'lakshmipur', nameEn: 'Lakshmipur', nameBn: 'লক্ষ্মীপুর', divisionEn: 'Chattogram', divisionBn: 'চট্টগ্রাম', lat: 22.9447, lng: 90.8282, dhakaOffsetMin: -2 },

  // Sylhet Division
  { id: 'sylhet', nameEn: 'Sylhet', nameBn: 'সিলেট', divisionEn: 'Sylhet', divisionBn: 'সিলেট', lat: 24.8949, lng: 91.8687, dhakaOffsetMin: -6 },
  { id: 'moulvibazar', nameEn: 'Moulvibazar', nameBn: 'মৌলভীবাজার', divisionEn: 'Sylhet', divisionBn: 'সিলেট', lat: 24.4829, lng: 91.7774, dhakaOffsetMin: -5 },
  { id: 'habiganj', nameEn: 'Habiganj', nameBn: 'হবিগঞ্জ', divisionEn: 'Sylhet', divisionBn: 'সিলেট', lat: 24.3749, lng: 91.4155, dhakaOffsetMin: -4 },
  { id: 'sunamganj', nameEn: 'Sunamganj', nameBn: 'সুনামগঞ্জ', divisionEn: 'Sylhet', divisionBn: 'সিলেট', lat: 25.0658, lng: 91.3950, dhakaOffsetMin: -5 },

  // Rajshahi Division
  { id: 'rajshahi', nameEn: 'Rajshahi', nameBn: 'রাজশাহী', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.3745, lng: 88.6042, dhakaOffsetMin: 7 },
  { id: 'bogura', nameEn: 'Bogura', nameBn: 'বগুড়া', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.8465, lng: 89.3777, dhakaOffsetMin: 4 },
  { id: 'pabna', nameEn: 'Pabna', nameBn: 'পাবনা', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.0064, lng: 89.2372, dhakaOffsetMin: 5 },
  { id: 'sirajganj', nameEn: 'Sirajganj', nameBn: 'সিরাজগঞ্জ', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.4534, lng: 89.7008, dhakaOffsetMin: 3 },
  { id: 'naogaon', nameEn: 'Naogaon', nameBn: 'নওগাঁ', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.7936, lng: 88.9318, dhakaOffsetMin: 6 },
  { id: 'chapai', nameEn: 'Chapainawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.5965, lng: 88.2776, dhakaOffsetMin: 8 },
  { id: 'joypurhat', nameEn: 'Joypurhat', nameBn: 'জয়পুরহাট', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 25.0947, lng: 89.0945, dhakaOffsetMin: 5 },
  { id: 'natore', nameEn: 'Natore', nameBn: 'নাটোর', divisionEn: 'Rajshahi', divisionBn: 'রাজশাহী', lat: 24.4102, lng: 89.0076, dhakaOffsetMin: 6 },

  // Khulna Division
  { id: 'khulna', nameEn: 'Khulna', nameBn: 'খুলনা', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 22.8456, lng: 89.5403, dhakaOffsetMin: 3 },
  { id: 'jashore', nameEn: 'Jashore', nameBn: 'যশোর', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.1664, lng: 89.2081, dhakaOffsetMin: 5 },
  { id: 'kushtia', nameEn: 'Kushtia', nameBn: 'কুষ্টিয়া', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.9013, lng: 89.1205, dhakaOffsetMin: 5 },
  { id: 'satkhira', nameEn: 'Satkhira', nameBn: 'সাতক্ষীরা', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 22.7185, lng: 89.0705, dhakaOffsetMin: 5 },
  { id: 'bagerhat', nameEn: 'Bagerhat', nameBn: 'বাগেরহাট', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 22.6516, lng: 89.7859, dhakaOffsetMin: 2 },
  { id: 'chuadanga', nameEn: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.6402, lng: 88.8418, dhakaOffsetMin: 6 },
  { id: 'jhenaidah', nameEn: 'Jhenaidah', nameBn: 'ঝিনাইদহ', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.545, lng: 89.1726, dhakaOffsetMin: 5 },
  { id: 'magura', nameEn: 'Magura', nameBn: 'মাগুরা', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.429, lng: 89.4364, dhakaOffsetMin: 4 },
  { id: 'meherpur', nameEn: 'Meherpur', nameBn: 'মেহেরপুর', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.8052, lng: 88.6724, dhakaOffsetMin: 7 },
  { id: 'narail', nameEn: 'Narail', nameBn: 'নড়াইল', divisionEn: 'Khulna', divisionBn: 'খুলনা', lat: 23.1163, lng: 89.584, dhakaOffsetMin: 3 },

  // Barishal Division
  { id: 'barishal', nameEn: 'Barishal', nameBn: 'বরিশাল', divisionEn: 'Barishal', divisionBn: 'বরিশাল', lat: 22.7010, lng: 90.3535, dhakaOffsetMin: 0 },
  { id: 'patuakhali', nameEn: 'Patuakhali', nameBn: 'পটুয়াখালী', divisionEn: 'Barishal', divisionBn: 'বরিশাল', lat: 22.3596, lng: 90.3299, dhakaOffsetMin: 0 },
  { id: 'bhola', nameEn: 'Bhola', nameBn: 'ভোলা', divisionEn: 'Barishal', divisionBn: 'বরিশাল', lat: 22.6859, lng: 90.6482, dhakaOffsetMin: -1 },
  { id: 'pirojpur', nameEn: 'Pirojpur', nameBn: 'পিরোজপুর', divisionEn: 'Barishal', divisionBn: 'বরিশাল', lat: 22.5841, lng: 89.9720, dhakaOffsetMin: 2 },
  { id: 'barguna', nameEn: 'Barguna', nameBn: 'বরগুনা', divisionEn: 'Barishal', divisionBn: 'বরিশাল', lat: 22.0953, lng: 90.1121, dhakaOffsetMin: 1 },
  { id: 'jhalokati', nameEn: 'Jhalokati', nameBn: 'ঝালকাঠি', divisionEn: 'Barishal', divisionBn: 'বরিশাল', lat: 22.5721, lng: 90.187, dhakaOffsetMin: 1 },

  // Rangpur Division
  { id: 'rangpur', nameEn: 'Rangpur', nameBn: 'রংপুর', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 25.7439, lng: 89.2752, dhakaOffsetMin: 4 },
  { id: 'dinajpur', nameEn: 'Dinajpur', nameBn: 'দিনাজপুর', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 25.6217, lng: 88.6355, dhakaOffsetMin: 7 },
  { id: 'gaibandha', nameEn: 'Gaibandha', nameBn: 'গাইবান্ধা', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 25.3288, lng: 89.5408, dhakaOffsetMin: 3 },
  { id: 'kurigram', nameEn: 'Kurigram', nameBn: 'কুড়িগ্রাম', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 25.8054, lng: 89.6362, dhakaOffsetMin: 3 },
  { id: 'panchagarh', nameEn: 'Panchagarh', nameBn: 'পঞ্চগড়', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 26.3411, lng: 88.5542, dhakaOffsetMin: 8 },
  { id: 'lalmonirhat', nameEn: 'Lalmonirhat', nameBn: 'লালমনিরহাট', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 25.9923, lng: 89.2847, dhakaOffsetMin: 5 },
  { id: 'nilphamari', nameEn: 'Nilphamari', nameBn: 'নীলফামারী', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 25.8483, lng: 88.9414, dhakaOffsetMin: 6 },
  { id: 'thakurgaon', nameEn: 'Thakurgaon', nameBn: 'ঠাকুরগাঁও', divisionEn: 'Rangpur', divisionBn: 'রংপুর', lat: 26.0418, lng: 88.4283, dhakaOffsetMin: 8 },

  // Mymensingh Division
  { id: 'mymensingh', nameEn: 'Mymensingh', nameBn: 'ময়মনসিংহ', divisionEn: 'Mymensingh', divisionBn: 'ময়মনসিংহ', lat: 24.7471, lng: 90.4203, dhakaOffsetMin: 0 },
  { id: 'jamalpur', nameEn: 'Jamalpur', nameBn: 'জামালপুর', divisionEn: 'Mymensingh', divisionBn: 'ময়মনসিংহ', lat: 24.9375, lng: 89.9378, dhakaOffsetMin: 2 },
  { id: 'sherpur', nameEn: 'Sherpur', nameBn: 'শেরপুর', divisionEn: 'Mymensingh', divisionBn: 'ময়মনসিংহ', lat: 25.0205, lng: 90.0153, dhakaOffsetMin: 2 },
  { id: 'netrokona', nameEn: 'Netrokona', nameBn: 'নেত্রকোণা', divisionEn: 'Mymensingh', divisionBn: 'ময়মনসিংহ', lat: 24.8709, lng: 90.7279, dhakaOffsetMin: -1 }
];

export interface PrayerTimeData {
  district: DistrictLocation;
  date: Date;
  times: {
    fajr: string;
    sunrise: string;
    ishraq: string;
    dhuhr: string;
    asr: string; // Hanafi
    maghrib: string; // Iftar
    isha: string;
    tahajjudEnd: string; // Sahri End
  };
  forbiddenTimes: {
    sunrise: string;
    noon: string;
    sunset: string;
  };
  nextPrayer: {
    nameEn: string;
    nameBn: string;
    timeStr: string;
    remainingMinutes: number;
  };
}

// ---------------------------------------------------------------------------
// Unified engine (8 Dec 2026): the same adhan method as src/utils/ramadanTimes.ts
// (Karachi 18° Fajr/Isha, Hanafi Asr, Asia/Dhaka, NO minute buffers), so the
// navbar strip / modal / date-bar show exactly the same times as the
// /namaz-somoy pages and the Ramadan calendar. Previously this file used
// custom solar math with buffers (Sehri = Fajr − 5, Maghrib = sunset + 2,
// Dhuhr + 4, Isha + 3), which disagreed with the new pages by minutes
// (e.g. Dhaka 9 Feb 2027: strip 05:14 vs new page 05:19).
// The district table above (incl. dhakaOffsetMin, still shown as a label in
// the modal's district list) and the returned string shapes are unchanged.
// ---------------------------------------------------------------------------

/** "05:19 AM" in Asia/Dhaka, Latin digits — same shape as before. */
function format12(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60000);
}

/**
 * Calculates prayer times for a given district and date.
 * The date is read as a Dhaka calendar day (getDhakaParts), so the strip,
 * modal and date-bar agree with /namaz-somoy for the same day.
 */
export function calculatePrayerTimes(
  district: DistrictLocation,
  date: Date = new Date()
): PrayerTimeData {
  const parts = getDhakaParts(date);
  const t = getDayTimes(district, parts.y, parts.m, parts.d);

  const fajrStr = format12(t.fajr);
  const sunriseStr = format12(t.sunrise);
  const ishraqStr = format12(addMinutes(t.sunrise, 15));
  const dhuhrStr = format12(t.dhuhr);
  const asrStr = format12(t.asr);
  const maghribStr = format12(t.maghrib);
  const ishaStr = format12(t.isha);
  // Sehri end = Fajr start (no −5 min buffer — same as the new pages).
  const sahriEndStr = fajrStr;

  // Forbidden prayer periods:
  // 1. Sunrise to Ishraq (sunrise + 15 min).
  // 2. Around zawal: dhuhr − 12 min to dhuhr − 2 min (same relation to
  //    solar noon as before; adhan dhuhr is solar noon + ~2 min).
  // 3. Sunset: 15 min before Maghrib up to Maghrib.
  const forbiddenSunrise = `${sunriseStr} - ${ishraqStr}`;
  const forbiddenNoon = `${format12(addMinutes(t.dhuhr, -12))} - ${format12(addMinutes(t.dhuhr, -2))}`;
  const forbiddenSunset = `${format12(addMinutes(t.maghrib, -15))} - ${maghribStr}`;

  // Next prayer by absolute instant (not local clock minutes, so the
  // countdown is right whatever timezone the device is set to).
  const prayers = [
    { nameEn: 'Fajr', nameBn: 'ফজর', at: t.fajr, str: fajrStr },
    { nameEn: 'Dhuhr', nameBn: 'যোহর', at: t.dhuhr, str: dhuhrStr },
    { nameEn: 'Asr (Hanafi)', nameBn: 'আসর (হানাফী)', at: t.asr, str: asrStr },
    { nameEn: 'Maghrib', nameBn: 'মাগরিব', at: t.maghrib, str: maghribStr },
    { nameEn: 'Isha', nameBn: 'এশা', at: t.isha, str: ishaStr },
  ];

  const nowMs = date.getTime();
  let nextPrayer = prayers[0];
  let remainingMinutes = 0;
  const upcoming = prayers.find((p) => p.at.getTime() > nowMs);
  if (upcoming) {
    nextPrayer = upcoming;
    remainingMinutes = Math.round((upcoming.at.getTime() - nowMs) / 60000);
  } else {
    // Next prayer is tomorrow's Fajr.
    const tomorrow = getDayTimes(district, parts.y, parts.m, parts.d + 1);
    nextPrayer = { nameEn: 'Fajr', nameBn: 'ফজর', at: tomorrow.fajr, str: format12(tomorrow.fajr) };
    remainingMinutes = Math.round((tomorrow.fajr.getTime() - nowMs) / 60000);
  }

  return {
    district,
    date,
    times: {
      fajr: fajrStr,
      sunrise: sunriseStr,
      ishraq: ishraqStr,
      dhuhr: dhuhrStr,
      asr: asrStr,
      maghrib: maghribStr,
      isha: ishaStr,
      tahajjudEnd: sahriEndStr
    },
    forbiddenTimes: {
      sunrise: forbiddenSunrise,
      noon: forbiddenNoon,
      sunset: forbiddenSunset
    },
    nextPrayer: {
      nameEn: nextPrayer.nameEn,
      nameBn: nextPrayer.nameBn,
      timeStr: nextPrayer.str,
      remainingMinutes
    }
  };
}

/**
 * Formats time string into Bengali numerals.
 * Example: "04:45 AM" -> "০৪:৪৫ AM"
 */
export function formatTimeInBengali(timeStr: string): string {
  const parts = timeStr.split(' ');
  const digits = toBengaliNumerals(parts[0]);
  return `${digits} ${parts[1]}`;
}
