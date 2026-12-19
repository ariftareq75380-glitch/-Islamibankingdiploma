import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileQuestion,
  RotateCcw,
  ShieldCheck,
  Trophy,
  XCircle,
} from 'lucide-react';
import { calculateExamScore, getExamBySlug } from '../data/exams';
import { ExamLeaderboard } from './ExamLeaderboard';
import {
  fetchMyRank,
  getDeviceId,
  submitAttemptIfBetter,
  type LeaderboardEntry,
  type SubmitOutcome,
} from '../utils/examAttempts';
import { toBengaliNumerals } from '../utils/dateUtils';

const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ'];

interface ExamPageProps {
  /** Exam slug — the full exam data is looked up here so exams.json
   *  stays in this lazy chunk, out of the initial bundle. */
  slug: string;
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

type Phase = 'intro' | 'running' | 'result';

/**
 * ফলাফল sessionStorage-এ রাখা হয় — রিলোড করলেও ফলাফল স্ক্রিনটাই
 * দেখাবে (ট্যাব বন্ধ করলে মুছে যাবে; "আবার দিন"/নতুন পরীক্ষায় মুছে যায়)।
 */
interface StoredResult {
  name: string;
  answers: Record<string, number>;
  result: ReturnType<typeof calculateExamScore>;
  timeUsed: number;
  submitOutcome?: SubmitOutcome | null;
  myRank?: number | null;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(Math.max(0, seconds) / 60);
  const s = Math.max(0, seconds) % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const ExamPage: React.FC<ExamPageProps> = ({ slug, lang, onNavigateUrl }) => {
  const exam = getExamBySlug(slug);
  if (!exam) return null;
  const totalSeconds = exam.durationMinutes * 60;
  const [phase, setPhase] = useState<Phase>('intro');
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof calculateExamScore> | null>(null);
  const [timeUsed, setTimeUsed] = useState(0);
  const [submitOutcome, setSubmitOutcome] = useState<SubmitOutcome | null>(null);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [deviceId] = useState(() => getDeviceId());
  /** insert শেষ হলে বাড়ে — ExamLeaderboard তখন তালিকা আবার fetch করে। */
  const [leaderboardRefresh, setLeaderboardRefresh] = useState(0);
  /** নিজের সারি insert চলাকালীনই দেখানো (fetch-এর আসল সারি এলে মিলে যাবে)। */
  const [pendingEntry, setPendingEntry] = useState<LeaderboardEntry | null>(null);

  const resultKey = `exam-result:${exam.slug}`;

  const persistResult = (extra: Partial<StoredResult>) => {
    try {
      const prev = JSON.parse(window.sessionStorage.getItem(resultKey) ?? '{}') as Partial<StoredResult>;
      window.sessionStorage.setItem(resultKey, JSON.stringify({ ...prev, ...extra }));
    } catch {
      // storage না থাকলে ফলাফল তবু স্ক্রিনে দেখাবে — শুধু রিলোডে থাকবে না।
    }
  };

  const clearStoredResult = () => {
    try {
      window.sessionStorage.removeItem(resultKey);
    } catch {
      // ignore
    }
  };

  // রিলোডে সংরক্ষিত ফলাফল ফিরিয়ে আনা (শুধু এই পরীক্ষার, শুধু একবার)।
  const restoredSlugRef = useRef<string | null>(null);
  useEffect(() => {
    if (restoredSlugRef.current === exam.slug) return;
    restoredSlugRef.current = exam.slug;
    try {
      const raw = window.sessionStorage.getItem(resultKey);
      if (!raw) return;
      const stored = JSON.parse(raw) as StoredResult;
      if (!stored || typeof stored !== 'object') return;
      if (!stored.result || typeof stored.result.score !== 'number') return;
      if (!stored.answers || typeof stored.answers !== 'object') return;
      if (typeof stored.name !== 'string') return;
      setName(stored.name);
      setAnswers(stored.answers);
      setResult(stored.result);
      setTimeUsed(typeof stored.timeUsed === 'number' ? stored.timeUsed : 0);
      if (stored.submitOutcome && typeof stored.submitOutcome.submitted === 'boolean') {
        setSubmitOutcome(stored.submitOutcome);
        if (stored.submitOutcome.submitted) {
          setPendingEntry({
            id: 'me-optimistic',
            exam_slug: exam.slug,
            name: stored.name.trim(),
            score: stored.result.score,
            total: stored.result.total,
            time_seconds: typeof stored.timeUsed === 'number' ? stored.timeUsed : 0,
            device_id: deviceId,
            created_at: new Date().toISOString(),
          });
        }
      }
      if (typeof stored.myRank === 'number') setMyRank(stored.myRank);
      setPhase('result');
    } catch {
      // ভাঙা সংরক্ষণ থাকলে শুরুর পেজই দেখাবে।
    }
  }, [exam.slug, resultKey, deviceId]);

  const currentQ = exam.questions[currentIndex];
  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);

  const doSubmit = () => {
    const r = calculateExamScore(exam, answers);
    const used = totalSeconds - timeLeft;
    const trimmedName = name.trim();
    setResult(r);
    setTimeUsed(used);
    setPhase('result');
    setShowConfirm(false);
    // নিজের সারি এখনই দেখানো — insert শেষ হলে fetch-এর আসল সারি এসে মিলবে।
    setPendingEntry({
      id: 'me-optimistic',
      exam_slug: exam.slug,
      name: trimmedName,
      score: r.score,
      total: r.total,
      time_seconds: used,
      device_id: deviceId,
      created_at: new Date().toISOString(),
    });
    persistResult({ name: trimmedName, answers, result: r, timeUsed: used, submitOutcome: null, myRank: null });
    // Leaderboard (best-effort): a failed insert never blocks the result.
    submitAttemptIfBetter({
      examSlug: exam.slug,
      name: trimmedName,
      score: r.score,
      total: r.total,
      timeSeconds: used,
      deviceId,
    }).then((outcome) => {
      setSubmitOutcome(outcome);
      persistResult({ submitOutcome: outcome });
      // জমা হয়নি (আগের সেরা ভালো / এরর) হলে optimistic সারি সরিয়ে নেওয়া।
      if (!outcome.submitted) setPendingEntry(null);
      // বাগ-ফিক্স: insert শেষ হওয়ার পর তালিকা আবার fetch করা — নইলে
      // ফলাফল স্ক্রিনে insert-এর আগের খালি তালিকাই থেকে যেত।
      setLeaderboardRefresh((k) => k + 1);
      fetchMyRank(exam.slug, r.score, used).then((rank) => {
        setMyRank(rank);
        persistResult({ myRank: rank });
      });
    });
  };
  const submitRef = useRef(doSubmit);
  submitRef.current = doSubmit;

  // Timer — only while running; hits 0 → auto-submit.
  useEffect(() => {
    if (phase !== 'running') return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          submitRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const handleStart = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 30) {
      setNameError(
        lang === 'bn'
          ? 'নাম ২ থেকে ৩০ অক্ষরের মধ্যে লিখুন (মেধাতালিকায় এই নাম দেখাবে)।'
          : 'Please enter a name of 2–30 characters (shown on the leaderboard).',
      );
      return;
    }
    setNameError('');
    setAnswers({});
    setCurrentIndex(0);
    setTimeLeft(totalSeconds);
    setResult(null);
    setSubmitOutcome(null);
    setMyRank(null);
    setPendingEntry(null);
    clearStoredResult();
    setPhase('running');
  };

  const handleRetake = () => {
    setAnswers({});
    setCurrentIndex(0);
    setTimeLeft(totalSeconds);
    setResult(null);
    setSubmitOutcome(null);
    setMyRank(null);
    setPendingEntry(null);
    clearStoredResult();
    setPhase('intro');
  };

  const selectOption = (optIndex: number) => {
    if (phase !== 'running') return;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optIndex }));
  };

  const timerDanger = timeLeft < 120;

  /* ---------- Intro / start screen ---------- */
  if (phase === 'intro') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 font-bengali">
        <button
          onClick={() => onNavigateUrl('/exam')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-emerald-800 mb-4"
        >
          <ChevronLeft className="w-4 h-4" />
          {lang === 'bn' ? 'সব পরীক্ষা' : 'All exams'}
        </button>

        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-br from-emerald-800 via-[#123B32] to-emerald-900 text-white p-6 sm:p-8">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E3C565] mb-2">
              <Award className="w-3.5 h-3.5" />
              <span>{exam.slug.startsWith('army-') ? (lang === 'bn' ? 'বাংলাদেশ সেনাবাহিনী · ধর্মীয় পরামর্শদানকারী কর্মকর্তা' : 'Bangladesh Army · Religious Counselling Officer') : <>NTRCA · {lang === 'bn' ? 'প্রিলিমিনারি' : 'Preliminary'}</>}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold leading-snug mb-2">
              {lang === 'bn' ? exam.titleBn : exam.titleEn}
            </h1>
            <p className="text-sm text-emerald-100/90 leading-relaxed">{exam.descriptionBn}</p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
              {[
                { icon: <FileQuestion className="w-4 h-4 text-emerald-700" />, label: 'প্রশ্ন', value: toBengaliNumerals(exam.questions.length) },
                { icon: <Clock3 className="w-4 h-4 text-emerald-700" />, label: 'সময়', value: `${toBengaliNumerals(exam.durationMinutes)} মিনিট` },
                { icon: <CheckCircle2 className="w-4 h-4 text-emerald-700" />, label: 'পাস মার্ক', value: `${toBengaliNumerals(exam.passPercent)}%` },
                { icon: <XCircle className="w-4 h-4 text-red-600" />, label: 'ভুলে কাটা', value: `−${toBengaliNumerals(exam.negativeMarking)}` },
              ].map((c) => (
                <div key={c.label} className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-3 text-center">
                  <div className="flex justify-center mb-1">{c.icon}</div>
                  <div className="text-[11px] text-stone-500 font-semibold">{c.label}</div>
                  <div className="text-sm font-bold text-stone-900">{c.value}</div>
                </div>
              ))}
            </div>

            <ul className="text-xs sm:text-sm text-stone-600 leading-relaxed space-y-1.5 mb-6 list-disc pl-5">
              <li>সময় শেষ হলে উত্তর নিজে থেকেই জমা হয়ে যাবে।</li>
              <li>সঠিক উত্তরে ১ নম্বর, ভুল উত্তরে {toBengaliNumerals(exam.negativeMarking)} নম্বর কাটা যাবে; না দিলে ০।</li>
              <li>জমা দেওয়ার পর স্কোর, সঠিক উত্তর ও ব্যাখ্যা — সব দেখতে পারবেন।</li>
              <li>মেধাতালিকায় উঠতে নাম লিখতে হবে (কোনো অ্যাকাউন্ট লাগে না)।</li>
            </ul>

            <label className="block text-sm font-bold text-stone-900 mb-1.5" htmlFor="exam-name">
              আপনার নাম <span className="text-red-600">*</span>
            </label>
            <input
              id="exam-name"
              type="text"
              value={name}
              maxLength={30}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: মোঃ আব্দুল্লাহ' : 'Your name'}
              className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 outline-none text-sm font-bengali mb-1.5"
            />
            {nameError ? (
              <p className="text-xs text-red-600 mb-4">{nameError}</p>
            ) : (
              <p className="text-[11px] text-stone-400 mb-4">মেধাতালিকায় এই নামটাই দেখাবে।</p>
            )}

            <button
              onClick={handleStart}
              className="w-full px-6 py-3.5 bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
            >
              {lang === 'bn' ? 'পরীক্ষা শুরু করুন' : 'Start Exam'}
            </button>
            <p className="text-[11px] text-stone-400 mt-3 text-center">উৎস: {exam.sourceBn}</p>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Result screen ---------- */
  if (phase === 'result' && result) {
    const radius = 62;
    const circumference = 2 * Math.PI * radius;
    const ringOffset = circumference * (1 - result.percent / 100);
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 font-bengali">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 sm:p-8 text-center mb-5">
          <div className="relative w-40 h-40 mx-auto mb-4">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 160 160">
              <circle cx="80" cy="80" r={radius} fill="none" stroke="#E7E5E4" strokeWidth="12" />
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={result.passed ? '#047857' : '#DC2626'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold text-stone-900">
                {toBengaliNumerals(result.score)}
                <span className="text-lg text-stone-400">/{toBengaliNumerals(result.total)}</span>
              </span>
              <span className="text-xs font-bold text-stone-500">{toBengaliNumerals(result.percent)}%</span>
            </div>
          </div>

          <h2 className="text-2xl font-extrabold text-stone-900 mb-1">
            {result.passed
              ? lang === 'bn'
                ? 'অভিনন্দন — আপনি উত্তীর্ণ!'
                : 'Congratulations — you passed!'
              : lang === 'bn'
                ? 'আরও প্রস্তুতি প্রয়োজন'
                : 'More practice needed'}
          </h2>
          <p className="text-sm text-stone-600 mb-4">
            {lang === 'bn'
              ? `${name.trim()} — ${toBengaliNumerals(result.correct)}টি সঠিক, ${toBengaliNumerals(result.wrong)}টি ভুল, ${toBengaliNumerals(result.skipped)}টি উত্তর দেননি। সময় লেগেছে ${formatTimer(timeUsed)}।`
              : `${name.trim()} — ${result.correct} correct, ${result.wrong} wrong, ${result.skipped} skipped. Time used ${formatTimer(timeUsed)}.`}
          </p>

          <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto mb-5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl py-3">
              <div className="text-lg font-extrabold text-emerald-800">{toBengaliNumerals(result.correct)}</div>
              <div className="text-[11px] font-semibold text-emerald-700">সঠিক</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl py-3">
              <div className="text-lg font-extrabold text-red-700">{toBengaliNumerals(result.wrong)}</div>
              <div className="text-[11px] font-semibold text-red-700">ভুল</div>
            </div>
            <div className="bg-stone-50 border border-stone-200 rounded-xl py-3">
              <div className="text-lg font-extrabold text-stone-700">{toBengaliNumerals(result.skipped)}</div>
              <div className="text-[11px] font-semibold text-stone-500">উত্তর দেননি</div>
            </div>
          </div>

          {submitOutcome && (
            <p className="text-xs text-stone-500 mb-5">
              {submitOutcome.submitted
                ? '✓ মেধাতালিকায় আপনার স্কোর জমা হয়েছে।'
                : submitOutcome.reason === 'not-better'
                  ? 'এই ডিভাইস থেকে আগের সেরা স্কোরটাই মেধাতালিকায় আছে।'
                  : 'এবার মেধাতালিকায় জমা হয়নি — পরে আবার চেষ্টা করুন।'}
            </p>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={handleRetake}
              className="w-full sm:w-auto px-6 py-3 bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'bn' ? 'আবার পরীক্ষা দিন' : 'Retake Exam'}</span>
            </button>
            <button
              onClick={() => onNavigateUrl('/exam')}
              className="w-full sm:w-auto px-6 py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-semibold rounded-xl transition-colors"
            >
              {lang === 'bn' ? 'সব পরীক্ষা দেখুন' : 'All Exams'}
            </button>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 sm:p-6 mb-5">
          <ExamLeaderboard
            examSlug={exam.slug}
            limit={10}
            highlightDeviceId={deviceId}
            myRank={myRank}
            refreshKey={leaderboardRefresh}
            pendingEntry={pendingEntry}
            lang={lang}
          />
        </div>

        {/* Per-question review */}
        <h3 className="text-base sm:text-lg font-bold text-stone-900 mb-3 px-1">
          {lang === 'bn' ? 'উত্তর পর্যালোচনা' : 'Answer Review'}
        </h3>
        <div className="space-y-3">
          {exam.questions.map((q, idx) => {
            const mine = answers[q.id];
            const isCorrect = mine === q.correctIndex;
            const skipped = mine === undefined;
            return (
              <div
                key={q.id}
                className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-5 ${
                  skipped ? 'border-stone-200' : isCorrect ? 'border-emerald-300' : 'border-red-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 font-semibold">
                    {toBengaliNumerals(idx + 1)} · {q.subject} · {q.paper === '17th' ? '১৭তম' : '১৮তম'}
                  </span>
                  {skipped ? (
                    <span className="font-bold text-stone-500">উত্তর দেননি</span>
                  ) : isCorrect ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> সঠিক (+১)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-red-600">
                      <XCircle className="w-3.5 h-3.5" /> ভুল (−{toBengaliNumerals(exam.negativeMarking)})
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base font-bold text-stone-900 leading-relaxed mb-3">{q.question}</p>
                <div className="space-y-1.5 mb-3">
                  {q.options.map((opt, oi) => {
                    const isRight = oi === q.correctIndex;
                    const isMine = oi === mine;
                    let cls = 'border-stone-200 bg-stone-50/60 text-stone-600';
                    if (isRight) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold';
                    else if (isMine) cls = 'border-red-400 bg-red-50 text-red-900 font-semibold';
                    return (
                      <div key={oi} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs sm:text-sm ${cls}`}>
                        <span className="w-6 h-6 rounded-full bg-white border border-stone-200 flex items-center justify-center font-bold text-xs shrink-0">
                          {OPTION_LETTERS[oi]}
                        </span>
                        <span className="flex-1">{opt}</span>
                        {isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                        {isMine && !isRight && <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
                <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200/70 text-xs sm:text-sm">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900 mb-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>ব্যাখ্যা</span>
                  </div>
                  <p className="text-stone-700 leading-relaxed">{q.explanation}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ---------- Running screen ---------- */
  const progress = Math.round((answeredCount / exam.questions.length) * 100);
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 font-bengali">
      {/* Sticky exam header */}
      <div className="sticky top-16 sm:top-16 z-20 bg-white rounded-2xl border border-stone-200 shadow-sm p-3 sm:p-4 mb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-emerald-800 truncate">
              {lang === 'bn' ? exam.titleBn : exam.titleEn}
            </p>
            <p className="text-[11px] text-stone-500">
              {lang === 'bn'
                ? `প্রশ্ন ${toBengaliNumerals(currentIndex + 1)}/${toBengaliNumerals(exam.questions.length)} · ${toBengaliNumerals(answeredCount)}টি দেওয়া হয়েছে`
                : `Question ${currentIndex + 1}/${exam.questions.length} · ${answeredCount} answered`}
            </p>
          </div>
          <div
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-extrabold shrink-0 ${
              timerDanger
                ? 'bg-red-50 text-red-700 border-red-300 animate-pulse'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <AlarmClock className="w-4 h-4" />
            <span>{toBengaliNumerals(formatTimer(timeLeft))}</span>
          </div>
        </div>
        <div className="h-1.5 bg-stone-100 rounded-full mt-3 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-600 to-[#C8A96B] rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question card */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 sm:p-7 mb-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 mb-3">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
            {currentQ.subject} · {currentQ.paper === '17th' ? '১৭তম' : '১৮তম'} · প্রশ্ন {toBengaliNumerals(currentQ.qNo)}
          </span>
          <span className="text-stone-400">{toBengaliNumerals(currentIndex + 1)} / {toBengaliNumerals(exam.questions.length)}</span>
        </div>
        <h2 className="text-base sm:text-lg font-bold text-stone-900 leading-relaxed mb-5">{currentQ.question}</h2>
        <div className="space-y-2.5">
          {currentQ.options.map((opt, oi) => {
            const selected = answers[currentQ.id] === oi;
            return (
              <button
                key={oi}
                onClick={() => selectOption(oi)}
                className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center gap-3 text-sm sm:text-base ${
                  selected
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold shadow-sm'
                    : 'border-stone-200 hover:border-emerald-500 hover:bg-stone-50 text-stone-800'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                    selected ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {OPTION_LETTERS[oi]}
                </span>
                <span className="flex-1 leading-relaxed">{opt}</span>
                {selected && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-5 mt-5 border-t border-stone-100">
          <button
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1 ${
              currentIndex === 0 ? 'text-stone-300 cursor-not-allowed' : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            {lang === 'bn' ? 'আগেরটি' : 'Previous'}
          </button>
          {currentIndex < exam.questions.length - 1 ? (
            <button
              onClick={() => setCurrentIndex((i) => Math.min(exam.questions.length - 1, i + 1))}
              className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <span>{lang === 'bn' ? 'পরের প্রশ্ন' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setShowConfirm(true)}
              className="px-6 py-2.5 bg-[#B45309] hover:bg-amber-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm"
            >
              {lang === 'bn' ? 'জমা দিন' : 'Submit'}
            </button>
          )}
        </div>
      </div>

      {/* Question palette */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5 mb-4">
        <p className="text-xs font-bold text-stone-700 mb-3">প্রশ্নের তালিকা</p>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {exam.questions.map((q, i) => {
            const answered = answers[q.id] !== undefined;
            const isCurrent = i === currentIndex;
            return (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(i)}
                className={`h-10 rounded-lg text-sm font-bold border transition-colors ${
                  isCurrent
                    ? 'bg-[#C8A96B] text-white border-[#B45309] ring-2 ring-amber-300'
                    : answered
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-emerald-400'
                }`}
              >
                {toBengaliNumerals(i + 1)}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-4 mt-3 text-[11px] text-stone-500">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> দেওয়া হয়েছে
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#C8A96B] inline-block" /> বর্তমান প্রশ্ন
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-stone-100 border border-stone-200 inline-block" /> বাকি আছে
          </span>
        </div>
      </div>

      {/* Submit button (always visible) */}
      <button
        onClick={() => setShowConfirm(true)}
        className="w-full px-6 py-3.5 bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
      >
        <Trophy className="w-4 h-4" />
        <span>{lang === 'bn' ? `জমা দিন (${toBengaliNumerals(answeredCount)}/${toBengaliNumerals(exam.questions.length)} দেওয়া হয়েছে)` : `Submit (${answeredCount}/${exam.questions.length} answered)`}</span>
      </button>

      {/* Submit confirmation modal (in-app, never native confirm()) */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowConfirm(false)}>
          <div
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 font-bengali"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-stone-900 mb-2">পরীক্ষা জমা দেবেন?</h3>
            <p className="text-sm text-stone-600 leading-relaxed mb-1">
              {toBengaliNumerals(answeredCount)}টি প্রশ্নের উত্তর দিয়েছেন,{' '}
              {toBengaliNumerals(exam.questions.length - answeredCount)}টি বাকি আছে।
            </p>
            <p className="text-xs text-stone-500 mb-5">
              জমা দেওয়ার পর উত্তর আর বদলানো যাবে না। বাকি সময়: {toBengaliNumerals(formatTimer(timeLeft))}।
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-semibold rounded-xl transition-colors"
              >
                ফিরে যান
              </button>
              <button
                onClick={doSubmit}
                className="flex-1 px-4 py-3 bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors"
              >
                জমা দিন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
