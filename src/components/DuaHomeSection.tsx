import React from 'react';
import { BookHeart, ChevronRight } from 'lucide-react';
import { getDuaIndexBySlug } from '../data/duaIndex';

// Homepage dua section — boxed card directly below the prayer card
// (owner's order 8 Dec 2026: the library must be findable by everyone;
// his 19:28 tweak: put it in a box/card, not a flat band;
// his 20:11 tweak: add a little coloring — soft gold-to-green card tint,
// gold icon tile, chips alternating green/gold tints.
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
    .map((slug) => getDuaIndexBySlug(slug))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  return (
    <section
      className="px-4 py-3 font-bengali"
      aria-label={lang === 'bn' ? 'দোয়ার ভান্ডার' : 'Dua Library'}
    >
      <div className="max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-amber-50 via-[#FCF8E9] to-emerald-50 border border-[#E7D9A8] rounded-2xl shadow-sm px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#F5E6B8] border border-[#E3C878] flex items-center justify-center shrink-0">
              <BookHeart className="w-5 h-5 text-[#047857]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#123B32] leading-tight">
                {lang === 'bn' ? 'দোয়ার ভান্ডার' : 'Dua Library'}
              </h2>
              <p className="text-xs text-stone-500 leading-snug">
                {lang === 'bn'
                  ? 'প্রতিদিনের দোয়া — আরবি, উচ্চারণ ও অর্থসহ · ১৩০টি দোয়া'
                  : 'Everyday duas — Arabic, transliteration & meaning · 130 duas'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateUrl('/dua')}
            className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#123B32] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>{lang === 'bn' ? 'সব দোয়া দেখুন' : 'View all duas'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {quickDuas.map((dua, i) => (
            <button
              key={dua.slug}
              onClick={() => onNavigateUrl(`/dua/${dua.slug}`)}
              className={`shrink-0 px-2.5 py-2 rounded-full border text-[#2F5238] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                i % 2 === 0
                  ? 'bg-[#EAF4E8] hover:bg-[#DCEED6] border-[#C8E0C2]'
                  : 'bg-[#FDF3D0] hover:bg-[#F9E9B8] border-[#EAD9A0]'
              }`}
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
