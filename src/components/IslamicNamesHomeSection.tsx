import React from 'react';
import { Baby, ChevronRight } from 'lucide-react';
import { ISLAMIC_NAMES } from '../data/islamicNames';

// Homepage Islamic-names section — boxed card directly below the hadith
// band, same green-gold house style as the DuaHomeSection card (soft
// gold-to-green tint, gold icon tile, alternating green/gold chips).
// Counts come from the names data, never hardcoded, so they can never
// drift from the pages.
interface IslamicNamesHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

const QUICK_LETTER_LINKS = [
  { path: '/islamic-names/chele/aa', labelBn: 'অ দিয়ে ছেলেদের নাম' },
  { path: '/islamic-names/meye/aa', labelBn: 'অ দিয়ে মেয়েদের নাম' },
  { path: '/islamic-names/chele/m', labelBn: 'ম দিয়ে ছেলেদের নাম' },
  { path: '/islamic-names/meye/s', labelBn: 'স দিয়ে মেয়েদের নাম' },
  { path: '/islamic-names/chele', labelBn: 'ছেলেদের সব নাম' },
  { path: '/islamic-names/meye', labelBn: 'মেয়েদের সব নাম' },
];

export const IslamicNamesHomeSection: React.FC<IslamicNamesHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  const boys = ISLAMIC_NAMES.filter((n) => n.gender === 'chele').length;
  const girls = ISLAMIC_NAMES.filter((n) => n.gender === 'meye').length;

  return (
    <section
      className="px-4 py-3 font-bengali"
      aria-label={lang === 'bn' ? 'ইসলামিক নাম' : 'Islamic Names'}
    >
      <div className="max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-amber-50 via-[#FCF8E9] to-emerald-50 border border-[#E7D9A8] rounded-2xl shadow-sm px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#F5E6B8] border border-[#E3C878] flex items-center justify-center shrink-0">
                <Baby className="w-5 h-5 text-[#047857]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#14532D] leading-tight">
                  {lang === 'bn' ? 'ইসলামিক নাম' : 'Islamic Names'}
                </h2>
                <p className="text-xs text-stone-500 leading-snug">
                  {lang === 'bn'
                    ? `অর্থসহ যাচাই করা নাম · ${boys} ছেলে + ${girls} মেয়ে`
                    : `Verified names with meanings · ${boys} boys + ${girls} girls`}
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigateUrl('/islamic-names')}
              className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#14532D] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব নাম দেখুন' : 'View all names'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_LETTER_LINKS.map((link, i) => (
              <button
                key={link.path}
                onClick={() => onNavigateUrl(link.path)}
                className={`shrink-0 px-2.5 py-2 rounded-full border text-[#2F5238] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  i % 2 === 0
                    ? 'bg-[#EAF4E8] hover:bg-[#DCEED6] border-[#C8E0C2]'
                    : 'bg-[#FDF3D0] hover:bg-[#F9E9B8] border-[#EAD9A0]'
                }`}
              >
                {link.labelBn}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
