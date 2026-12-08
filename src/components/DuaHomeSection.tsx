import React from 'react';
import { BookHeart, ChevronRight } from 'lucide-react';
import { getDuaBySlug } from '../data/duas';

// Homepage dua section — boxed card directly below the prayer card
// (owner's order 8 Dec 2026: the library must be findable by everyone;
// his 19:28 tweak: put it in a box/card, not a flat band).
// One section only: title + short line + "view all" button + quick-link
// chips to the most-searched everyday duas. Chip labels come from the dua
// data, never hardcoded, so they can never drift from the pages. Chip
// styling matches the hero's own quick chips (line 458, HeroSection).
const QUICK_DUA_SLUGS = [
  'ghumer-dua', // ঘুমানোর দোয়া
  'khawar-ager-dua', // খাওয়ার আগের দোয়া
  'mosjide-dhokar-dua', // মসজিদে ঢোকার দোয়া
  'sokaler-dua', // সকালের দোয়া
  'sondhar-dua', // সন্ধ্যার দোয়া
  'kodorer-rater-dua', // কদরের রাতের দোয়া
  'isme-azam-dua', // ইসমে আজমের দোয়া
  'iftarer-dua', // ইফতারের দোয়া
];

interface DuaHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

export const DuaHomeSection: React.FC<DuaHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  const quickDuas = QUICK_DUA_SLUGS
    .map((slug) => getDuaBySlug(slug))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  return (
    <section
      className="px-4 py-3 font-bengali"
      aria-label={lang === 'bn' ? 'দোয়ার ভান্ডার' : 'Dua Library'}
    >
      <div className="max-w-7xl mx-auto">
        <div className="bg-white border border-stone-200 rounded-2xl shadow-sm px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
              <BookHeart className="w-5 h-5 text-[#047857]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#14532D] leading-tight">
                {lang === 'bn' ? 'দোয়ার ভান্ডার' : 'Dua Library'}
              </h2>
              <p className="text-xs text-stone-500 leading-snug">
                {lang === 'bn'
                  ? 'প্রতিদিনের দোয়া — আরবি, উচ্চারণ ও অর্থসহ · ৩০টি দোয়া'
                  : 'Everyday duas — Arabic, transliteration & meaning · 30 duas'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateUrl('/dua')}
            className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#14532D] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>{lang === 'bn' ? 'সব দোয়া দেখুন' : 'View all duas'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {quickDuas.map((dua) => (
            <button
              key={dua.slug}
              onClick={() => onNavigateUrl(`/dua/${dua.slug}`)}
              className="shrink-0 px-2.5 py-2 rounded-full bg-[#EFF5EF] hover:bg-[#E2EEE2] border border-[#DCE7DC] text-[#2F5238] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
            >
              {dua.titleBn}
            </button>
          ))}
        </div>
        </div>
      </div>
    </section>
  );
};
