import React from 'react';
import { Award, CheckCircle2, ChevronRight, Clock3, FileQuestion, ListChecks, Sparkles, Trophy } from 'lucide-react';
import { EXAMS } from '../data/exams';
import { ExamLeaderboard } from './ExamLeaderboard';
import { toBengaliNumerals } from '../utils/dateUtils';

interface ExamHubPageProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export const ExamHubPage: React.FC<ExamHubPageProps> = ({ lang, onNavigateUrl }) => {
  const totalQuestions = EXAMS.reduce((sum, e) => sum + e.questions.length, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 font-bengali">
      {/* Hero — green-gold, like the dua/hadith bands */}
      <div className="rounded-2xl border-2 border-[#D4AF37]/60 bg-gradient-to-br from-emerald-800 via-[#14532D] to-emerald-900 text-white p-6 sm:p-8 shadow-sm mb-6 overflow-hidden relative">
        <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-[#D4AF37]/15" />
        <div className="absolute right-16 bottom-0 w-20 h-20 rounded-full bg-white/5" />
        <div className="relative">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E3C565] mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'মক টেস্ট · টাইমার · মেধাতালিকা' : 'Mock test · Timer · Leaderboard'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold leading-snug mb-2">পরীক্ষা কেন্দ্র</h1>
          <p className="text-sm text-emerald-100/90 leading-relaxed max-w-2xl">
            {lang === 'bn'
              ? 'যাচাই করা প্রশ্নে নিজেকে যাচাই করুন — সময় ধরে পরীক্ষা দিন, জমা দেওয়ার পর স্কোর আর সঠিক উত্তর দেখুন, মেধাতালিকায় নিজের জায়গা খুঁজে নিন।'
              : 'Test yourself with verified questions — timed exams, instant score with correct answers, and a leaderboard.'}
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-semibold">
              <FileQuestion className="w-3.5 h-3.5 text-[#E3C565]" />
              {toBengaliNumerals(EXAMS.length)}টি পরীক্ষা
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-semibold">
              <ListChecks className="w-3.5 h-3.5 text-[#E3C565]" />
              {toBengaliNumerals(totalQuestions)}টি যাচাই করা প্রশ্ন
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-semibold">
              <Trophy className="w-3.5 h-3.5 text-[#E3C565]" />
              অ্যাকাউন্ট ছাড়াই মেধাতালিকা
            </span>
          </div>
        </div>
      </div>

      {/* Exam cards */}
      <div className="space-y-5">
        {EXAMS.map((exam) => (
          <article
            key={exam.slug}
            className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden"
          >
            <div className="p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                      NTRCA
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                      নতুন
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-stone-900 leading-snug mb-1.5">
                    {lang === 'bn' ? exam.titleBn : exam.titleEn}
                  </h2>
                  <p className="text-sm text-stone-600 leading-relaxed mb-3">{exam.descriptionBn}</p>
                  <div className="flex flex-wrap gap-2 text-[11px] sm:text-xs font-semibold text-stone-600">
                    <span className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-full px-2.5 py-1">
                      <FileQuestion className="w-3.5 h-3.5 text-emerald-700" />
                      {toBengaliNumerals(exam.questions.length)}টি প্রশ্ন
                    </span>
                    <span className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-full px-2.5 py-1">
                      <Clock3 className="w-3.5 h-3.5 text-emerald-700" />
                      {toBengaliNumerals(exam.durationMinutes)} মিনিট
                    </span>
                    <span className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-full px-2.5 py-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      পাস {toBengaliNumerals(exam.passPercent)}%
                    </span>
                    <span className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-full px-2.5 py-1">
                      <Award className="w-3.5 h-3.5 text-emerald-700" />
                      ভুলে −{toBengaliNumerals(exam.negativeMarking)} নম্বর
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-3">উৎস: {exam.sourceBn}</p>
                </div>
                <button
                  onClick={() => onNavigateUrl(`/exam/${exam.slug}`)}
                  className="shrink-0 w-full sm:w-auto px-5 py-3 bg-emerald-800 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-1.5"
                >
                  <span>{lang === 'bn' ? 'পরীক্ষা দিন' : 'Start Exam'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Top 3 of this exam's leaderboard */}
              <div className="mt-5 pt-4 border-t border-stone-100">
                <ExamLeaderboard examSlug={exam.slug} limit={3} lang={lang} />
              </div>
            </div>
          </article>
        ))}
      </div>

      <p className="text-center text-xs text-stone-500 mt-6 leading-relaxed">
        {lang === 'bn'
          ? 'আরও পরীক্ষা আসছে — NTRCA কলেজ পর্যায়সহ। পরীক্ষা দিতে কোনো অ্যাকাউন্ট লাগে না; শুধু নাম লিখলেই মেধাতালিকায় উঠবে।'
          : 'More exams are coming, including the NTRCA college level. No account needed — just your name for the leaderboard.'}
      </p>
    </div>
  );
};
