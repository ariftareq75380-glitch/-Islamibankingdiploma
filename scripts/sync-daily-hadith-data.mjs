// Regenerates server-data/dailyHadithData.js from src/data/dailyHadiths.json (the
// single source of truth for the daily-hadith series, also imported by
// src/data/dailyHadiths.ts).
// Runs automatically as `prebuild` before `bun run build`, so the server
// copy can never drift from the JSON. Run by hand with:
//   node scripts/sync-daily-hadith-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'src/data/dailyHadiths.json'), 'utf8'));
const days = data.days;

const out = `// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/dailyHadiths.json (also imported by
// src/data/dailyHadiths.ts). Regenerate with:
//   node scripts/sync-daily-hadith-data.mjs
// (runs automatically as \`prebuild\` before \`bun run build\`).
// Kept as a plain JS module inside server-data/ so the serverless function can
// import it without a JSON import, which Vercel's runtime rejects.
// NOTE: grading strings are displayed exactly as stored — a null grading
// means no grade was verified, so no badge is shown (never invent one).
// Day 1 = 2026-11-18.
export const dailyHadithDays = ${JSON.stringify(days, null, 2)};

export const HADITH_SERIES_START = '2026-11-18';

function parseIsoDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return \`\${y}-\${m}-\${d}\`;
}

/**
 * Today's hadiths, date-driven (server time is UTC; Asia/Dhaka is
 * UTC+6, so "today" is computed in Dhaka time). When today's entry is
 * not published yet, the latest available day is returned WITH its own
 * date — the caller must show that date, never a wrong "আজকের" label.
 */
export function getTodayHadiths(now = new Date()) {
  const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const todayIso = toIsoDate(dhaka);
  const today = dailyHadithDays.find((d) => d.date === todayIso);
  if (today) return { entry: today, isToday: true };
  const latest = [...dailyHadithDays].sort((a, b) => b.day - a.day)[0];
  return { entry: latest, isToday: false };
}

export function getHadithsByDay(day) {
  return dailyHadithDays.find((d) => d.day === day);
}
`;

writeFileSync(join(root, 'server-data/dailyHadithData.js'), out, 'utf8');
const total = days.reduce((n, d) => n + d.hadiths.length, 0);
console.log(`server-data/dailyHadithData.js regenerated (${days.length} days, ${total} hadiths).`);
