import React from 'react';
import { PenLine, CheckCircle2, ArrowRight } from 'lucide-react';

interface WriteForUsBannerProps {
  onNavigateUrl: (url: string) => void;
  lang: 'bn' | 'en';
}

// Homepage "লেখক হোন" banner — invites visitors to submit guest articles.
// Every promise here is copied from the submit page itself
// (InformationalPages 'submit-article' rules): published under the
// writer's own name, reviewed before publishing, no payment for writers.
// NOTE: the submit page states NO review-time promise, so none is claimed
// here — do not add one (e.g. "7 days") without the owner approving it
// and adding it to the submit page first.
export const WriteForUsBanner: React.FC<WriteForUsBannerProps> = ({
  onNavigateUrl,
  lang
}) => {
  const promises = [
    lang === 'bn'
      ? 'প্রকাশিত লেখায় আপনার নাম লেখক হিসেবে থাকবে'
      : 'Published pieces carry your name as the author',
    lang === 'bn'
      ? 'প্রতিটি লেখা প্রকাশের আগে যাচাই করা হয়'
      : 'Every submission is reviewed before publishing',
    lang === 'bn'
      ? 'আপাতত লেখার জন্য কোনো পারিশ্রমিক দেওয়া হয় না'
      : 'No payment is offered for submissions at this time'
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#D4AF37]/50 bg-gradient-to-br from-[#14532D] via-[#0b3d20] to-[#047857] text-white shadow-xl">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 px-5 py-5 sm:px-8 sm:py-6 flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex-1">
            <span className="text-[11px] font-semibold tracking-wider text-[#D4AF37] uppercase">
              {lang === 'bn' ? 'অতিথি লেখক' : 'Guest Writers'}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold mt-1 font-bengali">
              {lang === 'bn' ? 'লেখক হোন — আপনার লেখা প্রকাশ করুন' : 'Become a Writer — Get Published Here'}
            </h2>
            <p className="text-xs sm:text-sm text-stone-200/90 mt-2 leading-relaxed font-bengali">
              {lang === 'bn'
                ? 'DIB, JAIBB/DAIBB, ইসলামী ব্যাংকিং বা ইসলামী অর্থনীতি নিয়ে আপনার লেখা এই সাইটে প্রকাশ করা হয়। আপনার লেখা প্রকাশ পেলে আপনার নামসহ দেখানো হবে, আর আপনি নিজেও সেটা শেয়ার করতে পারবেন।'
                : 'Write about DIB, JAIBB/DAIBB, Islamic banking or Islamic economics and get published on this site — with your name as the author.'}
            </p>
            <ul className="mt-3 space-y-1.5">
              {promises.map((p, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-stone-100 font-bengali">
                  <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="shrink-0">
            <button
              onClick={() => onNavigateUrl('/submit-article')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#c9a227] text-[#14532D] text-sm font-bold shadow-lg transition-colors cursor-pointer"
            >
              <PenLine className="w-4 h-4" />
              <span>{lang === 'bn' ? 'লেখা পাঠান' : 'Submit Your Writing'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
