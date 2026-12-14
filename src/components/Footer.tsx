import React, { useRef } from 'react';
import { Users } from 'lucide-react';
import { ActiveTab, SiteSettings } from '../types';

interface FooterProps {
  setActiveTab: (tab: ActiveTab) => void;
  openBlueprintModal: () => void;
  settings: SiteSettings;
  lang: 'bn' | 'en';
  onSecretAdminTrigger?: () => void;
  // Total site visits from Supabase (null = analytics tables not set up yet).
  totalVisitors?: number | null;
}

export const Footer: React.FC<FooterProps> = ({
  setActiveTab,
  openBlueprintModal,
  settings,
  lang,
  onSecretAdminTrigger,
  totalVisitors
}) => {
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<any>(null);

  const handleSecretTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      onSecretAdminTrigger?.();
    } else {
      tapTimerRef.current = setTimeout(() => {
        tapCountRef.current = 0;
      }, 1500);
    }
  };

  // URL-based pages (zakat / namaz / dua / ramadan / privacy / disclaimer)
  // navigate like the old "অন্যান্য রিসোর্স" links did: pushState + popstate
  // dispatch so App's router picks the tab up, then scroll to top.
  const goToUrl = (path: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#123B32] text-stone-300 border-t-2 border-[#C8A96B]/40 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8 mb-10">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-3.5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#F7F8F5] border border-[#C8A96B]/50 flex items-center justify-center shrink-0">
                <img src="/logo.svg" alt="Islamic Banking Diploma" className="w-8 h-8" />
              </div>
              <div>
                <span className="block text-base font-bold text-white tracking-tight leading-tight">
                  {lang === 'bn' ? settings.siteNameBn : settings.siteName}
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C8A96B] mt-0.5">
                  Learn • Research • Excel
                </span>
              </div>
            </div>
            <div className="w-12 h-0.5 bg-[#C8A96B] rounded-full" />

            <p className="text-stone-300/80 text-xs leading-relaxed max-w-sm font-bengali">
              {lang === 'bn'
                ? 'ডিআইবি ও NTRCA শিক্ষক নিয়োগ পরীক্ষার্থীদের জন্য উন্মুক্ত জ্ঞান পাঠাগার — প্রশ্ন ব্যাংক, মেধা সিরিজ, সমাধান ও গবেষণা।'
                : 'An open-access knowledge library for DIB & NTRCA candidates — question bank, Medha series, solutions & research.'}
            </p>

          </div>

          {/* Group 1: Exam Preparation */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C8A96B] mb-3">
              {lang === 'bn' ? 'পরীক্ষা প্রস্তুতি' : 'Exam Preparation'}
            </h4>
            <ul className="space-y-2 font-bengali text-xs">
              <li>
                <button
                  onClick={() => setActiveTab('diploma')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'ডিআইবি পার্ট-১ ও পার্ট-২' : 'DIB Part-1 & Part-2'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('previous-questions')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'বিগত বছরের প্রশ্ন ও উত্তর' : 'Past Year Question Papers'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('mock-test')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'মডেল টেস্ট ও কুইজ' : 'Mock Test & Quiz'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('exam')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'পরীক্ষা কেন্দ্র (MCQ)' : 'Exam Portal (MCQ)'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('pdf-library')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'সম্পূর্ণ পিডিএফ লাইব্রেরি' : 'Master PDF Repository'}
                </button>
              </li>
            </ul>
          </div>

          {/* Group 2: Study Resources */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C8A96B] mb-3">
              {lang === 'bn' ? 'অধ্যয়ন রিসোর্স' : 'Study Resources'}
            </h4>
            <ul className="space-y-2 font-bengali text-xs">
              <li>
                <button
                  onClick={() => setActiveTab('articles')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'ব্যাংকিং প্রবন্ধ ও কলাম' : 'Banking Research Articles'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('quran-hadith')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'কুরআন ও হাদিসে অর্থনীতি' : 'Quran & Hadith on Finance'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('fiqh-fatwa')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'ফিকহ ও শরীয়াহ ফতোয়া' : 'Fiqh & Fatwa Resolutions'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('faq')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'সচরাচর জিজ্ঞাসা (FAQ)' : 'Exam FAQs & Tips'}
                </button>
              </li>
            </ul>
          </div>

          {/* Group 3: Islamic Services (new tools — kept findable) */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C8A96B] mb-3">
              {lang === 'bn' ? 'ইসলামিক সেবা' : 'Islamic Services'}
            </h4>
            <ul className="space-y-2 font-bengali text-xs">
              <li>
                <button
                  onClick={() => {
                    setActiveTab('zakat-calculator');
                    if (typeof window !== 'undefined') {
                      window.history.pushState(null, '', '/zakat-calculator');
                    }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'যাকাত ক্যালকুলেটর' : 'Zakat Calculator'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/namaz-somoy')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'আজকের নামাজের সময়' : "Today's Prayer Times"}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/dua')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'দোয়ার ভান্ডার' : 'Dua Library'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/islamic-names')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'ইসলামিক নাম' : 'Islamic Names'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/hajj-umrah')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'হজ্জ ও ওমরাহ গাইড' : 'Hajj & Umrah Guide'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/ajker-hadis')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'আজকের হাদীস' : "Today's Hadith"}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/bisoy-ayat-hadis')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'বিষয়ভিত্তিক আয়াত-হাদীস' : 'Ayat & Hadith by Topic'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => goToUrl('/ramadan-calendar-2027')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'রমজান ক্যালেন্ডার ২০২৭' : 'Ramadan Calendar 2027'}
                </button>
              </li>
            </ul>
          </div>

          {/* Group 4: Help & Information */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C8A96B] mb-3">
              {lang === 'bn' ? 'সাহায্য ও তথ্য' : 'Help & Information'}
            </h4>
            <ul className="space-y-2 font-bengali text-xs">
              <li>
                <button
                  onClick={() => setActiveTab('contact')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'যোগাযোগ ও ফিডব্যাক' : 'Contact Helpdesk'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('submit-article')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'লেখা পাঠান' : 'Write for Us'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('about')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'আমাদের পরিচিতি' : 'About Our Mission'}
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveTab('bookmarks-view')}
                  className="hover:text-white transition-colors text-stone-300 py-1"
                >
                  {lang === 'bn' ? 'সংরক্ষিত বুকমার্কসমূহ' : 'Saved Bookmarks'}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Strip */}
        <div className="pt-6 border-t border-[#C8A96B]/25 flex flex-col sm:flex-row items-center justify-between gap-3 text-stone-400 text-[11px]">
          <div className="flex items-center gap-2">
            <span
              onClick={handleSecretTap}
              className="cursor-default select-none"
              title=""
            >
              © {new Date().getFullYear()} {settings.siteNameBn} ({settings.siteName}). All rights reserved.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-stone-300/80 text-center">
            {/* Total site visitors from Supabase (hidden until analytics is set up) */}
            {totalVisitors !== null && totalVisitors !== undefined && (
              <span className="flex items-center gap-1.5 text-stone-300 whitespace-nowrap">
                <Users className="w-3.5 h-3.5 text-[#C8A96B]" />
                <span>{lang === 'bn' ? 'মোট ভিজিটর' : 'Total visitors'}: <span className="font-bold text-white">{totalVisitors}</span></span>
              </span>
            )}
            {totalVisitors !== null && totalVisitors !== undefined && <span>·</span>}
            <span>Non-profit Islamic Educational Initiative</span>
            <span>·</span>
            <span>Made for DIB & NTRCA Students in Bangladesh</span>
            <span>·</span>
            <button
              onClick={() => goToUrl('/disclaimer')}
              className="hover:text-white transition-colors"
            >
              {lang === 'bn' ? 'দায়মুক্তি' : 'Disclaimer'}
            </button>
            <span>·</span>
            <button
              onClick={() => goToUrl('/privacy')}
              className="hover:text-white transition-colors"
            >
              {lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
