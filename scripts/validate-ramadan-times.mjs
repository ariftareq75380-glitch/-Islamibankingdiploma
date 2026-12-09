/**
 * Validate the adhan computation against web-verified ground truth.
 *
 * Usage: node scripts/validate-ramadan-times.mjs
 * Exit 0 = all anchors pass (±2 min). Exit 1 = any anchor fails — STOP,
 * do not push; investigate the method/coordinates before going live.
 *
 * Ground truth (verified 8 Dec 2026, Fiqa Hanafi 18°/18° Karachi + IFB 18°):
 * Tue 9 Feb 2027 — Dhaka 05:19 / 17:50 (UrduPoint, Wego, getwaqt, PakRoz,
 * everbud agree exactly); Sylhet 05:14 / 17:42 (Wego 05:14/17:43);
 * Chattogram 05:12 / 17:46 (UrduPoint, ZakatSuite, prayertime.online agree);
 * Khulna 05:21 / 17:54 (sources 05:22 / 17:54–17:55 — within ±2);
 * Rangpur 05:25 / 17:52 (farishtanamaz, TaqwaTools/Aladhan agree exactly).
 * CAUTION: UrduPoint's Rangpur Shia page shows 05:15/18:02 — that is Fiqa
 * Jafria, NOT the Hanafi anchor. Do not "fix" the anchors from that page.
 */
import { getDistrict, getDayTimes, formatTime24, getRamadanCalendar2027 } from '../server-data/ramadanTimes.js';

const ANCHORS = [
  { id: 'dhaka', sehri: '05:19', iftar: '17:50' },
  { id: 'sylhet', sehri: '05:14', iftar: '17:42' },
  { id: 'chattogram', sehri: '05:12', iftar: '17:46' },
  { id: 'khulna', sehri: '05:21', iftar: '17:54' },
  { id: 'rangpur', sehri: '05:25', iftar: '17:52' },
];

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

let failed = false;
console.log('Ramadan 2027 validation — Tue 9 Feb 2027 (1 Ramadan 1448, expected)\n');
for (const a of ANCHORS) {
  const district = getDistrict(a.id);
  const t = getDayTimes(district, 2027, 2, 9);
  const sehri = formatTime24(t.sehriEnd);
  const iftar = formatTime24(t.iftar);
  const dSehri = Math.abs(toMin(sehri) - toMin(a.sehri));
  const dIftar = Math.abs(toMin(iftar) - toMin(a.iftar));
  const ok = dSehri <= 2 && dIftar <= 2;
  if (!ok) failed = true;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${district.nameEn.padEnd(11)} Sehri ${sehri} (anchor ${a.sehri}, Δ${dSehri}m)  Iftar ${iftar} (anchor ${a.iftar}, Δ${dIftar}m)`,
  );
}

// Secondary cross-checks (5-waqt shape, Dhaka 9 Feb 2027):
// ZakatSuite Chattogram: Sunrise 06:28, Dhuhr 12:07, Iftar 17:46, Isha 19:02.
// ummah.one Dhaka: Dhuhr 12:14, Asr 04:14, Isha 07:07.
const dhaka = getDayTimes(getDistrict('dhaka'), 2027, 2, 9);
console.log(
  `\nDhaka 9 Feb 2027 — Fajr ${formatTime24(dhaka.fajr)}, Sunrise ${formatTime24(dhaka.sunrise)}, Dhuhr ${formatTime24(dhaka.dhuhr)}, Asr ${formatTime24(dhaka.asr)}, Maghrib ${formatTime24(dhaka.maghrib)}, Isha ${formatTime24(dhaka.isha)}`,
);
const ctg = getDayTimes(getDistrict('chattogram'), 2027, 2, 9);
console.log(
  `Chattogram 9 Feb 2027 — Sunrise ${formatTime24(ctg.sunrise)} (ZakatSuite 06:28), Dhuhr ${formatTime24(ctg.dhuhr)} (12:07), Isha ${formatTime24(ctg.isha)} (19:02)`,
);

// Calendar sanity: 30 rows, first row 9 Feb, last row 10 Mar, durations ~12–13h.
const rows = getRamadanCalendar2027(getDistrict('dhaka'));
const first = rows[0];
const last = rows[rows.length - 1];
const durationsOk = rows.every((r) => r.fastMinutes >= 700 && r.fastMinutes <= 820);
console.log(
  `\nCalendar rows: ${rows.length} (expect 30) — first রোজা ${first.rozaNo}: ${first.y}-${first.m}-${first.d} Sehri ${formatTime24(first.sehriEnd)} Iftar ${formatTime24(first.iftar)} — last রোজা ${last.rozaNo}: ${last.y}-${last.m}-${last.d} Sehri ${formatTime24(last.sehriEnd)} Iftar ${formatTime24(last.iftar)}`,
);
console.log(`Fast durations 700–820 min for all rows: ${durationsOk ? 'PASS' : 'FAIL'}`);
if (rows.length !== 30 || !durationsOk) failed = true;

console.log(failed ? '\nVALIDATION FAILED — do not push.' : '\nALL ANCHORS PASS.');
process.exit(failed ? 1 : 0);
