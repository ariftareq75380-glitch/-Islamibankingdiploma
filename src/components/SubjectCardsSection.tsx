import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Article } from '../types';
import { SUBJECTS, getSubjectArticles, getSubjectChips } from '../data/subjects';
import { toBengaliNumerals } from '../utils/dateUtils';

interface SubjectCardsSectionProps {
  articles: Article[];
  onOpenSubject: (code: string) => void;
  lang: 'bn' | 'en';
}

// Homepage "সাবজেক্ট অনুযায়ী পড়ুন" — the 12 DIB subject cards with a
// Part 1 / Part 2 toggle. Every card links to its subject hub
// (/subject/<code>). Cards show only what the live article data has:
// content chips from real articles, "শীঘ্রই আসছে" where a subject has
// nothing published yet (102 and all of Part 2 today).
export const SubjectCardsSection: React.FC<SubjectCardsSectionProps> = ({
  articles,
  onOpenSubject,
  lang
}) => {
  const [part, setPart] = useState<1 | 2>(1);
  const shown = SUBJECTS.filter((s) => s.part === part);

  return (
    <section id="subjects" className="py-8 sm:py-10 bg-white border-b border-stone-200 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-5">
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-stone-900 font-bengali">
            {lang === 'bn' ? 'DIB সাবজেক্ট অনুযায়ী পড়ুন' : 'DIB Subjects — Browse by Subject'}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed font-bengali">
            {lang === 'bn'
              ? 'ইসলামী ব্যাংকিং ডিপ্লোমা (DIB — Diploma in Islamic Banking) পার্ট ১ ও পার্ট ২-এর প্রতিটি সাবজেক্টের বই — বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর ও সম্পূর্ণ গাইড এক জায়গায়। নিজের সাবজেক্টে ক্লিক করুন।'
              : 'Books for every subject of the Diploma in Islamic Banking (DIB) Part 1 & Part 2 — past question papers, repeated-question answers and the complete guide in one place. Pick your subject.'}
          </p>
        </div>

        {/* Part 1 / Part 2 toggle */}
        <div className="inline-flex rounded-full bg-stone-100 border border-stone-200 p-1 mb-5" role="tablist" aria-label={lang === 'bn' ? 'পার্ট নির্বাচন' : 'Choose part'}>
          {([1, 2] as const).map((p) => (
            <button
              key={p}
              role="tab"
              aria-selected={part === p}
              onClick={() => setPart(p)}
              className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                part === p
                  ? 'bg-[#123B32] text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {lang === 'bn'
                ? `পার্ট ${toBengaliNumerals(p)} (${p === 1 ? '১০১–১০৬' : '২০১–২০৬'})`
                : `Part ${p} (${p === 1 ? '101–106' : '201–206'})`}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {shown.map((subject) => {
            const subjectArticles = getSubjectArticles(articles, subject.code);
            const chips = getSubjectChips(articles, subject.code);
            const hasContent = subjectArticles.length > 0;
            return (
              <a
                key={subject.code}
                href={`/subject/${subject.code}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenSubject(subject.code);
                }}
                className={`brand-card group flex items-start gap-3 rounded-2xl border-2 p-4 transition-all cursor-pointer min-h-[110px] ${
                  hasContent
                    ? 'bg-white border-stone-200 hover:border-[#C8A96B] hover:shadow-md'
                    : 'bg-stone-50 border-stone-200 opacity-80'
                }`}
              >
                {/* Code badge — green with a gold bottom border (demo style) */}
                <span className="shrink-0 w-14 h-14 rounded-xl bg-[#123B32] text-white flex items-center justify-center text-lg font-bold border-b-4 border-[#C8A96B]">
                  {toBengaliNumerals(subject.code)}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-bold text-stone-900 group-hover:text-[#047857] transition-colors leading-snug font-bengali">
                    {lang === 'bn' ? subject.nameBn : subject.nameEn}
                  </span>
                  <span className="block text-xs text-stone-500 mt-0.5 leading-snug line-clamp-1">
                    {lang === 'bn' ? subject.nameEn : subject.nameBn}
                  </span>
                  <span className="flex flex-wrap gap-1.5 mt-2 min-h-[3.25rem] content-start">
                    {hasContent ? (
                      chips.map((chip) => (
                        <span key={chip} className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {chip}
                        </span>
                      ))
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-stone-200 text-stone-500">
                        {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}
                      </span>
                    )}
                  </span>
                </span>
                <ChevronRight className="w-5 h-5 text-[#C8A96B] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
              </a>
            );
          })}
        </div>

        {/* Exam-pattern line REMOVED 4 Dec 2026 (his call): the homepage
            stays clean — the pattern (100 marks, pass 45, 3 hours, 5 of 8)
            already lives in every subject hub's exam-pattern table and in
            the guides. */}
      </div>
    </section>
  );
};
