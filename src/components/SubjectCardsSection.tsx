import React, { useState } from 'react';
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
    <section className="py-8 sm:py-10 bg-white border-b border-stone-200 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-5">
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-stone-900 font-bengali">
            {lang === 'bn' ? 'সাবজেক্ট অনুযায়ী পড়ুন' : 'Browse by Subject'}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed font-bengali">
            {lang === 'bn'
              ? 'নিজের সাবজেক্টে ক্লিক করুন — মডেল উত্তর, গাইড ও বারবার আসা প্রশ্ন এক জায়গায়।'
              : 'Pick your subject — model answers, guides and repeated questions in one place.'}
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
                  ? 'bg-[#14532D] text-white shadow-sm'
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
                className={`group flex items-start gap-3 rounded-2xl border-2 p-4 transition-all cursor-pointer min-h-[110px] ${
                  hasContent
                    ? 'bg-white border-stone-200 hover:border-[#D4AF37] hover:shadow-md'
                    : 'bg-stone-50 border-stone-200 opacity-80'
                }`}
              >
                {/* Code badge — green with a gold bottom border (demo style) */}
                <span className="shrink-0 w-14 h-14 rounded-xl bg-[#14532D] text-white flex items-center justify-center text-lg font-bold border-b-4 border-[#D4AF37]">
                  {toBengaliNumerals(subject.code)}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-bold text-stone-900 group-hover:text-[#047857] transition-colors leading-snug font-bengali">
                    {lang === 'bn' ? subject.nameBn : subject.nameEn}
                  </span>
                  <span className="block text-xs text-stone-500 mt-0.5 leading-snug">
                    {lang === 'bn' ? subject.nameEn : subject.nameBn}
                  </span>
                  <span className="flex flex-wrap gap-1.5 mt-2">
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
                <ChevronRight className="w-5 h-5 text-[#D4AF37] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
              </a>
            );
          })}
        </div>

        {/* Full DIB subjects table — all 12 codes, one place. Every paper
            carries the same marks: full marks 100, pass mark 45 (verified:
            Nov 2026 Code 106 paper header). */}
        <div className="mt-10">
          <h3 className="text-lg sm:text-xl font-bold text-stone-900 font-bengali mb-3">
            {lang === 'bn' ? 'DIB Part 1 ও Part 2 — সব সাবজেক্ট এক নজরে' : 'DIB Part 1 & Part 2 — All Subjects at a Glance'}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-stone-200">
            <table className="w-full border-collapse text-sm bg-white">
              <thead>
                <tr className="bg-[#14532D] text-white">
                  <th className="border border-stone-300 px-3 py-2 text-left font-bold">{lang === 'bn' ? 'কোড' : 'Code'}</th>
                  <th className="border border-stone-300 px-3 py-2 text-left font-bold">{lang === 'bn' ? 'বিষয়' : 'Subject'}</th>
                  <th className="border border-stone-300 px-3 py-2 text-left font-bold">{lang === 'bn' ? 'পূর্ণমান' : 'Full Marks'}</th>
                  <th className="border border-stone-300 px-3 py-2 text-left font-bold">{lang === 'bn' ? 'পাস নম্বর' : 'Pass Mark'}</th>
                </tr>
              </thead>
              <tbody>
                {([1, 2] as const).map((p) => (
                  <React.Fragment key={p}>
                    <tr className="bg-emerald-50">
                      <td colSpan={4} className="border border-stone-300 px-3 py-2 font-bold text-[#14532D]">
                        {lang === 'bn'
                          ? `DIB Part ${toBengaliNumerals(p)} (${p === 1 ? '১০১–১০৬' : '২০১–২০৬'})`
                          : `DIB Part ${p} (${p === 1 ? '101–106' : '201–206'})`}
                      </td>
                    </tr>
                    {SUBJECTS.filter((s) => s.part === p).map((s) => (
                      <tr key={s.code} className="even:bg-stone-50">
                        <td className="border border-stone-300 px-3 py-2 font-bold text-stone-900 whitespace-nowrap">
                          {toBengaliNumerals(s.code)}
                        </td>
                        <td className="border border-stone-300 px-3 py-2 text-stone-800">
                          <span className="block font-semibold">{lang === 'bn' ? s.nameBn : s.nameEn}</span>
                          <span className="block text-xs text-stone-500">{lang === 'bn' ? s.nameEn : s.nameBn}</span>
                        </td>
                        <td className="border border-stone-300 px-3 py-2 text-stone-700 whitespace-nowrap">
                          {toBengaliNumerals(100)}
                        </td>
                        <td className="border border-stone-300 px-3 py-2 text-stone-700 whitespace-nowrap">
                          {toBengaliNumerals(45)}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
