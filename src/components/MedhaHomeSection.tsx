import React from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import { MEDHA_BOOKS } from '../data/medhaBooks';
import { toBengaliNumerals } from '../utils/dateUtils';

// Homepage মেধা সিরিজ band (12 Dec 2026) — the promo reel sends people
// to the website to download, so the books must be findable from home.
// Counts come from the data file, never hardcoded.
interface MedhaHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export const MedhaHomeSection: React.FC<MedhaHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  const totalQuestions = MEDHA_BOOKS.reduce((s, b) => s + b.questions, 0);
  return (
    <section className="px-4 py-3 font-bengali" aria-label="মেধা সিরিজ">
      <div className="max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-emerald-50 via-[#F2F8F0] to-amber-50 border border-[#CBE3C8] rounded-2xl shadow-sm px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#DFF0DC] border border-[#A9D3A4] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-[#14532D]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#14532D] leading-tight">
                  {lang === 'bn' ? 'মেধা সিরিজ — ফ্রি বই' : 'Medha Series — Free Books'}
                </h2>
                <p className="text-xs text-stone-500 leading-snug">
                  {lang === 'bn'
                    ? `বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ${toBengaliNumerals(MEDHA_BOOKS.length)}টি বই · ${toBengaliNumerals(totalQuestions.toLocaleString('en-US'))} প্রশ্ন · সম্পূর্ণ বিনামূল্যে`
                    : `${MEDHA_BOOKS.length} free exam-prep books · ${totalQuestions.toLocaleString('en-US')} questions`}
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigateUrl('/medha')}
              className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#14532D] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'বইগুলো দেখুন' : 'View books'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {MEDHA_BOOKS.map((b, i) => (
              <button
                key={b.slug}
                onClick={() => onNavigateUrl(`/medha/${b.slug}`)}
                className={`min-h-[36px] px-3 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                  i % 2 === 0
                    ? 'bg-white border-[#A9D3A4] text-[#14532D] hover:bg-emerald-50'
                    : 'bg-[#FCF3D9] border-[#E3C878] text-[#7A5B00] hover:bg-[#F5E6B8]'
                }`}
              >
                {b.subjectBn}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
