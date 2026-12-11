/**
 * আজকের হাদীস — দৈনিক ৪-হাদীস WhatsApp সিরিজের সাইট-রূপ।
 * Source of truth: src/data/dailyHadiths.json (Day 1 = 2026-11-18,
 * Day 24 = 2026-12-11; 24 days × 4 = 96 hadiths; Arabic + Bengali
 * recovered verbatim from the 06:00 WhatsApp messages — see
 * ~/workspace/daily-hadith/data-audit.md).
 * The server copy server-data/dailyHadithData.js is generated from this JSON by
 * scripts/sync-daily-hadith-data.mjs (runs in `prebuild`), so the
 * prerender (api/og.js) can never drift from what the SPA shows.
 * Grading is displayed exactly as stored — null means no grade was
 * verified, so no badge is shown (never invent a grade).
 */
import dailyHadithsJson from './dailyHadiths.json';

export interface DailyHadith {
  theme: string;
  /** null = Arabic not available (kept as-is, never reconstructed). */
  arabic: string | null;
  bengali: string;
  source: string;
  /** null = no verified grading — render with no grade badge. */
  grading: string | null;
}

export interface DailyHadithDay {
  day: number;
  /** ISO date (YYYY-MM-DD) of the WhatsApp delivery. */
  date: string;
  hadiths: DailyHadith[];
}

/** Day 1 of the series: 18 November 2026. */
export const HADITH_SERIES_START = '2026-11-18';

const daysData = dailyHadithsJson as { days: DailyHadithDay[] };
export const DAILY_HADITH_DAYS: DailyHadithDay[] = daysData.days;

function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Day number for a calendar date: Day 1 = 2026-11-18. */
export function hadithDayNumberForDate(date: Date): number {
  const start = parseIsoDate(HADITH_SERIES_START);
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((day.getTime() - start.getTime()) / 86400000) + 1;
}

export function getHadithsByDay(day: number): DailyHadithDay | undefined {
  return DAILY_HADITH_DAYS.find((d) => d.day === day);
}

/**
 * Today's hadiths, date-driven. When today's entry is not published
 * yet, the latest available day is returned WITH its own date — the
 * caller must show that date, never a wrong "আজকের" label.
 */
export function getTodayHadiths(now: Date = new Date()): {
  entry: DailyHadithDay;
  isToday: boolean;
} {
  const todayIso = toIsoDate(now);
  const today = DAILY_HADITH_DAYS.find((d) => d.date === todayIso);
  if (today) return { entry: today, isToday: true };
  const latest = [...DAILY_HADITH_DAYS].sort((a, b) => b.day - a.day)[0];
  return { entry: latest, isToday: false };
}

export const LATEST_HADITH_DAY: number =
  DAILY_HADITH_DAYS.length > 0 ? Math.max(...DAILY_HADITH_DAYS.map((d) => d.day)) : 0;
