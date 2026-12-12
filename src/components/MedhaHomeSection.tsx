import React from 'react';
import { ChevronRight } from 'lucide-react';
import { MEDHA_BOOKS } from '../data/medhaBooks';
import { toBengaliNumerals } from '../utils/dateUtils';

// Homepage মেধা সিরিজ section (12 Dec 2026) — styled like the DIB
// SubjectCardsSection below it (owner order 12 Dec: "মেধা DIB-র মতো
// সাজাবে"): white band, big heading, grid of white cards with a green
// badge (gold bottom border), chips and gold chevron. The promo reel
// sends people to the website to download, so the books must be
// findable from home. Counts come from the data file, never hardcoded.
interface MedhaHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export const MedhaHomeSection: React.FC<MedhaHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  const totalQuestions = MEDHA_BOOKS.reduce((s, b) => s + b.questions, 0);
  return (
    <section id="medha" className="py-8 sm:py-10 bg-white border-b border-stone-200 font-sans" aria-label="মেধা সিরিজ">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-stone-900 font-bengali">
              {lang === 'bn' ? 'মেধা সিরিজ — ফ্রি বই' : 'Medha Series — Free Books'}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed font-bengali">
              {lang === 'bn'
                ? `বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ${toBengaliNumerals(MEDHA_BOOKS.length)}টি বই · ${toBengaliNumerals(totalQuestions.toLocaleString('en-US'))} প্রশ্ন · সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।`
                : `${MEDHA_BOOKS.length} free exam-prep books · ${totalQuestions.toLocaleString('en-US')} questions · download free.`}
            </p>
          </div>
          <button
            onClick={() => onNavigateUrl('/medha')}
            className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#14532D] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer font-bengali"
          >
            {lang === 'bn' ? 'বইগুলো দেখুন' : 'View books'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {MEDHA_BOOKS.map((book, i) => (
            <a
              key={book.slug}
              href={`/medha/${book.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigateUrl(`/medha/${book.slug}`);
              }}
              className="group flex items-start gap-3 rounded-2xl border-2 p-4 transition-all cursor-pointer min-h-[110px] bg-white border-stone-200 hover:border-[#D4AF37] hover:shadow-md"
            >
              {/* Serial badge — same green/gold treatment as DIB code badges */}
              <span className="shrink-0 w-14 h-14 rounded-xl bg-[#14532D] text-white flex items-center justify-center text-lg font-bold border-b-4 border-[#D4AF37]">
                {toBengaliNumerals(i + 1)}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-base font-bold text-stone-900 group-hover:text-[#047857] transition-colors leading-snug font-bengali">
                  {book.titleBn}
                </span>
                <span className="block text-xs text-stone-500 mt-0.5 leading-snug line-clamp-1 font-bengali">
                  {book.subjectBn}
                </span>
                <span className="flex flex-wrap gap-1.5 mt-2 min-h-[3.25rem] content-start">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 font-bengali">
                    {lang === 'bn' ? 'সম্পূর্ণ ফ্রি' : 'Free'}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 font-bengali">
                    {lang === 'bn'
                      ? `${toBengaliNumerals(book.questions.toLocaleString('en-US'))} প্রশ্ন`
                      : `${book.questions.toLocaleString('en-US')} questions`}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 font-bengali">
                    {lang === 'bn'
                      ? `${toBengaliNumerals(book.pages)} পৃষ্ঠা`
                      : `${book.pages} pages`}
                  </span>
                </span>
              </span>
              <ChevronRight className="w-5 h-5 text-[#D4AF37] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
