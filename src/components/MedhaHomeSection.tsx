import React from 'react';
import { ChevronRight } from 'lucide-react';
import { MEDHA_BOOKS } from '../data/medhaBooks';
import { toBengaliNumerals } from '../utils/dateUtils';

// Homepage মেধা সিরিজ section (12 Dec 2026) — DIB-style cards, then
// owner asked for MORE COLOR + a clear BORDER (12 Dec 08:45 "কালার করো
// আরোও", "বর্ডার"): section wrapped in a gold-bordered rounded gradient
// card (like the dua section), each book card gets an alternating
// green/gold/teal/lime gradient tint with a matching colored border,
// gradient serial tile and a solid gold "সম্পূর্ণ ফ্রি" chip. Counts come
// from the data file, never hardcoded.
interface MedhaHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

// Full class strings only (Tailwind cannot see dynamically built names).
const CARD_PALETTES = [
  {
    card: 'bg-gradient-to-br from-emerald-100 via-emerald-50 to-teal-50 border-emerald-400 hover:border-emerald-600',
    tile: 'bg-gradient-to-br from-[#123B32] to-[#047857] border-[#C8A96B]',
    chip: 'bg-white/80 text-emerald-900 border-emerald-300',
  },
  {
    card: 'bg-gradient-to-br from-amber-100 via-amber-50 to-yellow-50 border-amber-400 hover:border-amber-600',
    tile: 'bg-gradient-to-br from-[#8A6D1F] to-[#C9A227] border-[#123B32]',
    chip: 'bg-white/80 text-amber-900 border-amber-300',
  },
  {
    card: 'bg-gradient-to-br from-teal-100 via-teal-50 to-emerald-50 border-teal-400 hover:border-teal-600',
    tile: 'bg-gradient-to-br from-[#0F766E] to-[#14B8A6] border-[#C8A96B]',
    chip: 'bg-white/80 text-teal-900 border-teal-300',
  },
  {
    card: 'bg-gradient-to-br from-lime-100 via-lime-50 to-amber-50 border-lime-400 hover:border-lime-600',
    tile: 'bg-gradient-to-br from-[#3F6212] to-[#65A30D] border-[#C8A96B]',
    chip: 'bg-white/80 text-lime-900 border-lime-300',
  },
];

export const MedhaHomeSection: React.FC<MedhaHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  const totalQuestions = MEDHA_BOOKS.reduce((s, b) => s + b.questions, 0);
  return (
    <section id="medha" className="py-8 sm:py-10 bg-white border-b border-stone-200 font-sans" aria-label="মেধা সিরিজ">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Bordered rounded gradient wrapper — same treatment as the dua section */}
        <div className="bg-gradient-to-br from-amber-50 via-[#FCF8E9] to-emerald-50 border-2 border-[#C8A96B] rounded-3xl shadow-sm px-4 py-5 sm:px-6 sm:py-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[#123B32] font-bengali">
                {lang === 'bn' ? 'মেধা সিরিজ — ফ্রি বই' : 'Medha Series — Free Books'}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed font-bengali">
                {lang === 'bn'
                  ? `বিসিএস, এনটিআরসিএ, প্রাইমারি ও সরকারি নিয়োগ পরীক্ষার প্রস্তুতির বই — বিষয়ভিত্তিক প্রশ্ন, উত্তর ও ব্যাখ্যা। ${toBengaliNumerals(MEDHA_BOOKS.length)}টি বই · ${toBengaliNumerals(totalQuestions.toLocaleString('en-US'))} প্রশ্ন · সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।`
                  : `Exam-prep books for BCS, NTRCA, primary & govt recruitment — topic-wise questions, answers & explanations. ${MEDHA_BOOKS.length} books · ${totalQuestions.toLocaleString('en-US')} questions · download free.`}
              </p>
            </div>
            <button
              onClick={() => onNavigateUrl('/medha')}
              className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#123B32] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer font-bengali"
            >
              {lang === 'bn' ? 'বইগুলো দেখুন' : 'View books'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {MEDHA_BOOKS.map((book, i) => {
              const palette = CARD_PALETTES[i % CARD_PALETTES.length];
              return (
                <a
                  key={book.slug}
                  href={`/medha/${book.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateUrl(`/medha/${book.slug}`);
                  }}
                  className={`brand-card group flex items-start gap-3 rounded-2xl border-2 p-4 shadow-sm transition-all cursor-pointer min-h-[110px] hover:shadow-md ${palette.card}`}
                >
                  {/* Serial badge — gradient tile, gold/green bottom border */}
                  <span
                    className={`shrink-0 w-14 h-14 rounded-xl text-white flex items-center justify-center text-lg font-bold border-b-4 shadow-sm ${palette.tile}`}
                  >
                    {toBengaliNumerals(i + 1)}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-base font-bold text-stone-900 group-hover:text-[#047857] transition-colors leading-snug font-bengali">
                      {book.titleBn}
                    </span>
                    <span className="block text-xs text-stone-600 mt-0.5 leading-snug font-bengali">
                      {lang === 'bn'
                        ? 'বিসিএস • এনটিআরসিএ • প্রাইমারি প্রস্তুতি — প্রশ্ন, উত্তর ও ব্যাখ্যা'
                        : 'BCS • NTRCA • Primary prep — questions, answers & explanations'}
                    </span>
                    <span className="flex flex-wrap gap-1.5 mt-2 min-h-[3.25rem] content-start">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#C8A96B] text-[#123B32] border border-[#B8860B] font-bengali">
                        {lang === 'bn' ? 'সম্পূর্ণ ফ্রি' : 'Free'}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border font-bengali ${palette.chip}`}
                      >
                        {lang === 'bn'
                          ? `${toBengaliNumerals(book.questions.toLocaleString('en-US'))} প্রশ্ন`
                          : `${book.questions.toLocaleString('en-US')} questions`}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border font-bengali ${palette.chip}`}
                      >
                        {lang === 'bn'
                          ? `${toBengaliNumerals(book.pages)} পৃষ্ঠা`
                          : `${book.pages} pages`}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-5 h-5 text-[#B8860B] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
