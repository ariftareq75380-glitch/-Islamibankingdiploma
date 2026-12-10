/**
 * মেধাতালিকা (অ্যাকাউন্ট ছাড়া) — Supabase `exam_attempts` টেবিল।
 * স্কিমা (মালিকের নির্দেশে বানানো): id uuid PK default gen_random_uuid(),
 * exam_slug text NOT NULL, name text NOT NULL, score numeric NOT NULL,
 * total int NOT NULL, time_seconds int NOT NULL, device_id text NOT NULL,
 * created_at timestamptz default now(). RLS on: anon SELECT + anon INSERT;
 * anon UPDATE/DELETE নেই।
 *
 * নিয়ম: একই ডিভাইস থেকে এক পরীক্ষায় শুধু সেরা স্কোরটাই থাকে — জমা
 * দেওয়ার আগে ওই (exam_slug, device_id)-র সেরা স্কোর দেখে তার চেয়ে
 * ভালো হলেই insert হয়। টেবিল না থাকলে বা নেট ব্যর্থ হলে insert ফেল
 * করবে — তখন ফলাফল তবু দেখাবে, শুধু মেধাতালিকায় "এবার জমা হয়নি" লাইন
 * দেখাবে; পরীক্ষা কখনো আটকাবে না।
 */
import { supabase } from './supabase';

export interface LeaderboardEntry {
  id: string;
  exam_slug: string;
  name: string;
  score: number;
  total: number;
  time_seconds: number;
  device_id: string;
  created_at: string;
}

const DEVICE_KEY = 'exam-device-id';

/** ব্রাউজার-ভিত্তিক ডিভাইস আইডি — localStorage-এ একবার বানিয়ে রাখা হয়। */
export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function fetchTopAttempts(
  examSlug: string,
  limit: number,
): Promise<{ entries: LeaderboardEntry[]; error: boolean }> {
  try {
    const { data, error } = await supabase
      .from('exam_attempts')
      .select('id, exam_slug, name, score, total, time_seconds, device_id, created_at')
      .eq('exam_slug', examSlug)
      .order('score', { ascending: false })
      .order('time_seconds', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(limit);
    if (error || !data) return { entries: [], error: true };
    return { entries: data as LeaderboardEntry[], error: false };
  } catch {
    return { entries: [], error: true };
  }
}

async function fetchBestScoreForDevice(examSlug: string, deviceId: string): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from('exam_attempts')
      .select('score')
      .eq('exam_slug', examSlug)
      .eq('device_id', deviceId)
      .order('score', { ascending: false })
      .limit(1);
    if (error || !data || data.length === 0) return null;
    return Number(data[0].score);
  } catch {
    return null;
  }
}

export type SubmitOutcome =
  | { submitted: true }
  | { submitted: false; reason: 'not-better' | 'error' };

/** সেরা স্কোরের চেয়ে ভালো হলেই insert করে; ব্যর্থতা ফলাফল আটকায় না। */
export async function submitAttemptIfBetter(args: {
  examSlug: string;
  name: string;
  score: number;
  total: number;
  timeSeconds: number;
  deviceId: string;
}): Promise<SubmitOutcome> {
  try {
    const best = await fetchBestScoreForDevice(args.examSlug, args.deviceId);
    if (best !== null && args.score <= best) {
      return { submitted: false, reason: 'not-better' };
    }
    const { error } = await supabase.from('exam_attempts').insert({
      exam_slug: args.examSlug,
      name: args.name,
      score: args.score,
      total: args.total,
      time_seconds: args.timeSeconds,
      device_id: args.deviceId,
    });
    if (error) return { submitted: false, reason: 'error' };
    return { submitted: true };
  } catch {
    return { submitted: false, reason: 'error' };
  }
}

/** আমার অবস্থান: স্কোরে বড় + (সমান স্কোরে সময়ে ছোট) — এমন এন্ট্রির সংখ্যা + ১। */
export async function fetchMyRank(
  examSlug: string,
  score: number,
  timeSeconds: number,
): Promise<number | null> {
  try {
    const higher = await supabase
      .from('exam_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('exam_slug', examSlug)
      .gt('score', score);
    if (higher.error) return null;
    const tiedFaster = await supabase
      .from('exam_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('exam_slug', examSlug)
      .eq('score', score)
      .lt('time_seconds', timeSeconds);
    if (tiedFaster.error) return null;
    return 1 + (higher.count ?? 0) + (tiedFaster.count ?? 0);
  } catch {
    return null;
  }
}
