import React, { useEffect, useState } from 'react';
import { Crown, Medal, Trophy } from 'lucide-react';
import { fetchTopAttempts, type LeaderboardEntry } from '../utils/examAttempts';
import { toBengaliNumerals } from '../utils/dateUtils';

interface ExamLeaderboardProps {
  examSlug: string;
  limit: number;
  /** এই ডিভাইসের এন্ট্রি হাইলাইট করবে (আমার সারি সোনালি হবে)। */
  highlightDeviceId?: string | null;
  /** ফলাফল পেজ থেকে আসা আমার অবস্থান (#N) — থাকলে নিচে দেখাবে। */
  myRank?: number | null;
  lang: 'bn' | 'en';
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function rankBadge(rank: number) {
  if (rank === 1) return <Crown className="w-4 h-4 text-[#B45309]" />;
  if (rank === 2) return <Medal className="w-4 h-4 text-stone-400" />;
  if (rank === 3) return <Medal className="w-4 h-4 text-amber-700" />;
  return (
    <span className="w-4 text-center text-xs font-bold text-stone-500">
      {toBengaliNumerals(rank)}
    </span>
  );
}

export const ExamLeaderboard: React.FC<ExamLeaderboardProps> = ({
  examSlug,
  limit,
  highlightDeviceId,
  myRank,
  lang,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    fetchTopAttempts(examSlug, limit).then(({ entries: list, error }) => {
      if (!alive) return;
      setEntries(list);
      setFailed(error);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [examSlug, limit]);

  return (
    <div className="font-bengali">
      <div className="flex items-center gap-2 mb-3">
        <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
          <Trophy className="w-4 h-4" />
        </span>
        <h3 className="text-sm sm:text-base font-bold text-stone-900">
          {lang === 'bn' ? 'মেধাতালিকা' : 'Leaderboard'}
        </h3>
      </div>

      {loading ? (
        <p className="text-xs text-stone-500 py-3 text-center">লোড হচ্ছে…</p>
      ) : failed ? (
        <p className="text-xs text-stone-500 py-3 text-center">
          {lang === 'bn' ? 'মেধাতালিকা এখন লোড হয়নি — পরে আবার দেখুন।' : 'Leaderboard could not be loaded.'}
        </p>
      ) : entries.length === 0 ? (
        <p className="text-xs text-stone-500 py-3 text-center">
          {lang === 'bn'
            ? 'এখনো কেউ এই পরীক্ষা দেয়নি — আপনিই প্রথম হোন!'
            : 'No one has taken this exam yet — be the first!'}
        </p>
      ) : (
        <ol className="space-y-1.5">
          {entries.map((e, i) => {
            const rank = i + 1;
            const isMine = highlightDeviceId ? e.device_id === highlightDeviceId : false;
            return (
              <li
                key={e.id}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs sm:text-sm ${
                  isMine
                    ? 'bg-amber-50 border-amber-300 font-bold'
                    : rank === 1
                      ? 'bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200'
                      : 'bg-white border-stone-200'
                }`}
              >
                <span className="shrink-0 w-5 flex justify-center">{rankBadge(rank)}</span>
                <span className="flex-1 truncate text-stone-800">
                  {e.name}
                  {isMine && (
                    <span className="ml-2 text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">
                      আপনি
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-stone-500 text-[11px]">{formatTime(e.time_seconds)}</span>
                <span className="shrink-0 font-bold text-emerald-800">
                  {toBengaliNumerals(e.score)}
                  <span className="text-stone-400 font-semibold">/{toBengaliNumerals(e.total)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {myRank !== null && myRank !== undefined && (
        <p className="mt-3 text-center text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          {lang === 'bn'
            ? `আপনার অবস্থান: ${toBengaliNumerals(myRank)} নম্বর`
            : `Your rank: #${myRank}`}
        </p>
      )}
    </div>
  );
};
