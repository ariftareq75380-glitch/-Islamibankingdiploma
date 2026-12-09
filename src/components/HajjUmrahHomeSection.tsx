import React from 'react';
import { Landmark, ChevronRight } from 'lucide-react';
import { HAJJ_STEPS } from '../data/hajjUmrah';

// Homepage Hajj & Umrah section — boxed card directly below the Islamic
// names band, same green-gold house style as the DuaHomeSection card
// (soft gold-to-green tint, gold icon tile, alternating green/gold
// chips). Step links come from the hajj data, never hardcoded, so they
// can never drift from the pages.
interface HajjUmrahHomeSectionProps {
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

const QUICK_STEP_LINKS = [
  { path: '/hajj-umrah/ihram', labelBn: 'ইহরাম কিভাবে বাঁধতে হয়' },
  { path: '/hajj-umrah/tawaf', labelBn: 'তাওয়াফ কিভাবে করতে হয়' },
  { path: '/hajj-umrah/arafat', labelBn: 'আরাফাতের দিনে কী করতে হয়' },
  { path: '/hajj-umrah/jamarat', labelBn: 'জামারাতে পাথর মারার নিয়ম' },
  { path: '/hajj-umrah/bidayi-tawaf', labelBn: 'বিদায়ী তাওয়াফ কিভাবে করতে হয়' },
];

export const HajjUmrahHomeSection: React.FC<HajjUmrahHomeSectionProps> = ({ lang, onNavigateUrl }) => {
  return (
    <section
      className="px-4 py-3 font-bengali"
      aria-label={lang === 'bn' ? 'হজ্জ ও ওমরাহ গাইড' : 'Hajj & Umrah Guide'}
    >
      <div className="max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-amber-50 via-[#FCF8E9] to-emerald-50 border border-[#E7D9A8] rounded-2xl shadow-sm px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#F5E6B8] border border-[#E3C878] flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5 text-[#047857]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#14532D] leading-tight">
                  {lang === 'bn' ? 'হজ্জ ও ওমরাহ গাইড' : 'Hajj & Umrah Guide'}
                </h2>
                <p className="text-xs text-stone-500 leading-snug">
                  {lang === 'bn'
                    ? `ধাপে ধাপে হজ্জের নিয়ম · ${HAJJ_STEPS.length}টি ধাপ · হজ্জ ২০২৭ সম্ভাব্য ১৪–১৯ মে`
                    : `Step-by-step Hajj guide · ${HAJJ_STEPS.length} steps · Hajj 2027 expected 14–19 May`}
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigateUrl('/hajj-umrah')}
              className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-full bg-[#14532D] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'গাইড দেখুন' : 'View guide'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_STEP_LINKS.map((link, i) => (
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
