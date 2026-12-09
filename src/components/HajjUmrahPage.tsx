/**
 * হজ্জ ও ওমরাহ গাইড — /hajj-umrah hub + /hajj-umrah/:slug step pages.
 * One component for both (like DuaLibraryPage): App.tsx passes the slug
 * from the URL; no slug = the hub. An unknown slug is a real 404 —
 * App.tsx never falls back to the hub (the prerender 404s it too).
 * Content comes from src/data/hajjUmrah.ts (verified, used as-is —
 * Arabic and reference strings are never re-worded; a null arabicBlock
 * shows no Arabic block at all, and dua content is linked to
 * /dua/<slug>, never duplicated).
 */
import { useEffect } from 'react';
import {
  HAJJ_HUB,
  HAJJ_STEPS,
  HAJJ_HUB_TITLE,
  HAJJ_HUB_DESCRIPTION,
  getHajjStepBySlug,
  getNextHajjStep,
  getPrevHajjStep,
  hajjStepTitle,
  hajjStepDescription,
  hajjStepCanonicalPath,
  type HajjStep,
  type HajjFaq,
} from '../data/hajjUmrah';
import { updateSEOMetadata } from '../utils/seo';

interface HajjUmrahPageProps {
  lang: 'bn' | 'en';
  slug?: string | null;
  onNavigateUrl: (path: string) => void;
}

function NavLink({
  path,
  label,
  onNavigateUrl,
  primary,
}: {
  path: string;
  label: string;
  onNavigateUrl: (path: string) => void;
  primary?: boolean;
}) {
  return (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        onNavigateUrl(path);
      }}
      className={`text-sm font-bold px-4 py-2.5 rounded-full min-h-[44px] inline-flex items-center ${
        primary
          ? 'bg-emerald-800 hover:bg-emerald-900 text-white'
          : 'bg-white border border-stone-300 hover:border-emerald-700 text-emerald-900'
      }`}
    >
      {label}
    </a>
  );
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6">
      <h2 className="text-lg font-bold text-emerald-950 mb-3">{title}</h2>
      {children}
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-sm sm:text-base leading-relaxed text-stone-700">
          <span className="shrink-0 mt-0.5 w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center">
            ✓
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-sm sm:text-base leading-relaxed text-stone-700">
          <span className="shrink-0 w-7 h-7 rounded-full bg-emerald-800 text-white text-sm font-bold flex items-center justify-center">
            {i + 1}
          </span>
          <span className="pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function FaqList({ faqs }: { faqs: HajjFaq[] }) {
  return (
    <div className="space-y-4">
      {faqs.map((f) => (
        <div key={f.q}>
          <h3 className="font-bold text-stone-900 text-sm sm:text-base">{f.q}</h3>
          <p className="mt-1 text-sm leading-relaxed text-stone-600">{f.a}</p>
        </div>
      ))}
    </div>
  );
}

function StepSequenceCard({ step, onNavigateUrl }: { step: HajjStep; onNavigateUrl: (path: string) => void }) {
  return (
    <a
      href={`/hajj-umrah/${step.slug}`}
      onClick={(e) => {
        e.preventDefault();
        onNavigateUrl(`/hajj-umrah/${step.slug}`);
      }}
      className="block bg-white border border-stone-200 hover:border-emerald-600 rounded-2xl p-4 sm:p-5 transition-colors min-h-[44px]"
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0 w-9 h-9 rounded-full bg-emerald-800 text-white font-bold flex items-center justify-center">
          {step.stepNo}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-amber-700">
            ধাপ {step.stepNo} • {step.day}
          </p>
          <h3 className="mt-0.5 text-base sm:text-lg font-bold text-emerald-950 leading-snug">
            {step.shortTitle}
          </h3>
          <p className="mt-1 text-sm text-stone-600 leading-relaxed line-clamp-2">{step.intro}</p>
          <p className="mt-2 text-xs font-semibold text-emerald-700">{step.titleBn} →</p>
        </div>
      </div>
    </a>
  );
}

export default function HajjUmrahPage({ slug, onNavigateUrl }: HajjUmrahPageProps) {
  const step = slug ? getHajjStepBySlug(slug) : undefined;

  useEffect(() => {
    if (step) {
      updateSEOMetadata({
        title: hajjStepTitle(step),
        description: hajjStepDescription(step),
        canonicalPath: hajjStepCanonicalPath(step),
        breadcrumbs: [
          { name: 'হোম', url: '/' },
          { name: 'হজ্জ ও ওমরাহ গাইড', url: '/hajj-umrah' },
          { name: step.titleBn, url: hajjStepCanonicalPath(step) },
        ],
        faq: step.faqs.map((f) => ({ question: f.q, answer: f.a })),
      });
    } else {
      updateSEOMetadata({
        title: HAJJ_HUB_TITLE,
        description: HAJJ_HUB_DESCRIPTION,
        canonicalPath: '/hajj-umrah',
        breadcrumbs: [
          { name: 'হোম', url: '/' },
          { name: 'হজ্জ ও ওমরাহ গাইড', url: '/hajj-umrah' },
        ],
        faq: HAJJ_HUB.faqs.map((f) => ({ question: f.q, answer: f.a })),
      });
    }
  }, [step]);

  const header = (eyebrow: string, title: string, intro: string, isStep: boolean) => (
    <div className="bg-emerald-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <nav className="text-xs text-emerald-200/80 mb-3" aria-label="ব্রেডক্রাম্ব">
          <a href="/" onClick={(e) => { e.preventDefault(); onNavigateUrl('/'); }} className="hover:underline">হোম</a>
          <span className="mx-2">/</span>
          {isStep ? (
            <>
              <a href="/hajj-umrah" onClick={(e) => { e.preventDefault(); onNavigateUrl('/hajj-umrah'); }} className="hover:underline">হজ্জ ও ওমরাহ গাইড</a>
              <span className="mx-2">/</span>
              <span>{step?.shortTitle}</span>
            </>
          ) : (
            <span>হজ্জ ও ওমরাহ গাইড</span>
          )}
        </nav>
        <p className="text-amber-300 text-xs sm:text-sm font-semibold tracking-wide mb-1">{eyebrow}</p>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-snug">{title}</h1>
        <p className="mt-2 text-emerald-100/90 text-sm sm:text-base leading-relaxed">{intro}</p>
      </div>
    </div>
  );

  // ---- Single step page ----
  if (step) {
    const prev = getPrevHajjStep(step);
    const next = getNextHajjStep(step);
    return (
      <div className="font-bengali bg-stone-50 min-h-screen">
        {header(
          `হজ্জ ও ওমরাহ গাইড • ধাপ ${step.stepNo} / ${HAJJ_STEPS.length} • ${step.day}`,
          step.titleBn,
          step.intro,
          true,
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {/* What to do, in order */}
          <SectionCard title="যা করতে হবে (ধাপে ধাপে)">
            <NumberedList items={step.steps} />
          </SectionCard>

          {/* Rite-specific Arabic dhikr (talbiyah / Arafah dua) */}
          {step.arabicBlock && (
            <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-emerald-950">{step.arabicBlock.label}</h2>
              <p className="text-2xl sm:text-3xl leading-[2] text-stone-900 text-right font-medium" dir="rtl" lang="ar">
                {step.arabicBlock.arabic}
              </p>
              <div>
                <h3 className="text-sm font-bold text-emerald-950 mb-1">উচ্চারণ</h3>
                <p className="text-base sm:text-lg leading-relaxed text-stone-800">{step.arabicBlock.transliteration}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-emerald-950 mb-1">অর্থ</h3>
                <p className="text-base sm:text-lg leading-relaxed text-stone-800">{step.arabicBlock.meaning}</p>
              </div>
              <p className="text-sm text-stone-500">
                <span className="font-semibold text-stone-700">উৎস: </span>
                {step.arabicBlock.source}
              </p>
            </section>
          )}

          {/* Quran / Hadith references */}
          {step.references.length > 0 && (
            <SectionCard title="কুরআন ও হাদীসের দলিল">
              <div className="space-y-5">
                {step.references.map((r, i) => (
                  <div key={i}>
                    {r.arabic && (
                      <p className="text-xl sm:text-2xl leading-[1.9] text-stone-900 text-right font-medium" dir="rtl" lang="ar">
                        {r.arabic}
                      </p>
                    )}
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-stone-700">{r.translation}</p>
                    <p className="mt-1 text-xs text-stone-500">
                      <span className="font-semibold text-stone-700">উৎস: </span>
                      {r.source}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* Related duas — linked, never duplicated */}
          {step.duaLinks.length > 0 && (
            <SectionCard title="এই ধাপের দোয়া">
              <p className="text-sm text-stone-600 leading-relaxed mb-3">
                দোয়াগুলো দোয়ার ভান্ডারে আছে — আরবি, উচ্চারণ, অর্থ ও উৎসসহ সেখানে পড়ুন।
              </p>
              <div className="flex flex-wrap gap-2">
                {step.duaLinks.map((d) => (
                  <NavLink key={d.slug} path={`/dua/${d.slug}`} label={`${d.label} →`} onNavigateUrl={onNavigateUrl} />
                ))}
              </div>
            </SectionCard>
          )}

          {/* Items to carry */}
          {step.items.length > 0 && (
            <SectionCard title="যা সাথে রাখবেন">
              <BulletList items={step.items} />
            </SectionCard>
          )}

          {/* Common mistakes */}
          <SectionCard title="সাধারণ ভুলগুলো">
            <div className="space-y-2">
              {step.mistakes.map((m, i) => (
                <p key={i} className="flex gap-2 text-sm sm:text-base leading-relaxed text-stone-700">
                  <span className="shrink-0 mt-0.5 w-5 h-5 rounded-full bg-red-100 text-red-800 text-xs font-bold flex items-center justify-center">✕</span>
                  <span>{m}</span>
                </p>
              ))}
            </div>
          </SectionCard>

          {/* FAQ */}
          {step.faqs.length > 0 && (
            <SectionCard title="সচরাচর জিজ্ঞাসা">
              <FaqList faqs={step.faqs} />
            </SectionCard>
          )}

          {/* Prev / next step + back to hub */}
          <div className="flex flex-wrap gap-3">
            <NavLink path="/hajj-umrah" label="← হজ্জ ও ওমরাহ গাইড" onNavigateUrl={onNavigateUrl} primary />
            {prev && (
              <NavLink path={`/hajj-umrah/${prev.slug}`} label={`← আগের ধাপ: ${prev.shortTitle}`} onNavigateUrl={onNavigateUrl} />
            )}
            {next && (
              <NavLink path={`/hajj-umrah/${next.slug}`} label={`পরের ধাপ: ${next.shortTitle} →`} onNavigateUrl={onNavigateUrl} />
            )}
          </div>

          {/* Full sequence for orientation */}
          <section>
            <h2 className="text-lg font-bold text-emerald-950 mb-3">হজ্জের পুরো ধাপক্রম</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {HAJJ_STEPS.map((s) => (
                <StepSequenceCard key={s.slug} step={s} onNavigateUrl={onNavigateUrl} />
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ---- Hub page ----
  return (
    <div className="font-bengali bg-stone-50 min-h-screen">
      {header(
        `হজ্জ ও ওমরাহ গাইড • ${HAJJ_STEPS.length}টি ধাপ • হজ্জ ২০২৭ সম্ভাব্য ১৪–১৯ মে`,
        'হজ্জ ও ওমরাহ গাইড',
        HAJJ_HUB.intro,
        false,
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Step sequence */}
        <section>
          <h2 className="text-lg font-bold text-emerald-950 mb-1">হজ্জের ধাপক্রম — ইহরাম থেকে বিদায়ী তাওয়াফ</h2>
          <p className="text-sm text-stone-600 mb-4">প্রতিটি ধাপে ক্লিক করলে বিস্তারিত পাতা খুলবে — কী করতে হবে, দোয়া, দলিল, সাধারণ ভুল ও প্রশ্নোত্তরসহ।</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {HAJJ_STEPS.map((s) => (
              <StepSequenceCard key={s.slug} step={s} onNavigateUrl={onNavigateUrl} />
            ))}
          </div>
        </section>

        {/* Hajj vs Umrah + three types */}
        <SectionCard title="হজ্জ কয় ধরনের?">
          <p className="text-sm sm:text-base leading-relaxed text-stone-700 mb-4">
            হজ্জ ফরজ ইবাদত (সামর্থ্যবান মুসলিমের উপর জীবনে একবার), আর উমরাহ সুন্নত — বছরের যেকোনো সময় করা যায়। উমরাহতে শুধু ইহরাম, তাওয়াফ, সাঈ ও মাথা মুণ্ডন/চুল ছাঁটা; মিনা, আরাফাত, জামারাত ও কুরবানি উমরাহতে নেই। হজ্জ তিনভাবে করা যায়:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {HAJJ_HUB.hajjTypes.map((t) => (
              <div key={t.name} className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-4">
                <h3 className="font-bold text-emerald-950">{t.name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone-700">{t.desc}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Hajj 2027 dates */}
        <SectionCard title="হজ্জ ২০২৭ — সম্ভাব্য তারিখ">
          <p className="text-sm sm:text-base leading-relaxed text-stone-700">{HAJJ_HUB.dates2027}</p>
        </SectionCard>

        {/* Cost — variable, no invented figure */}
        <SectionCard title="খরচ কত?">
          <p className="text-sm sm:text-base leading-relaxed text-stone-700">{HAJJ_HUB.costNote}</p>
        </SectionCard>

        {/* Required documents */}
        <SectionCard title="প্রয়োজনীয় কাগজপত্র">
          <BulletList items={HAJJ_HUB.documents} />
        </SectionCard>

        {/* Packing list */}
        <SectionCard title="প্যাকিং তালিকা">
          <BulletList items={HAJJ_HUB.packing} />
        </SectionCard>

        {/* Common mistakes */}
        <SectionCard title="সাধারণ ভুলগুলো">
          <div className="space-y-2">
            {HAJJ_HUB.mistakes.map((m, i) => (
              <p key={i} className="flex gap-2 text-sm sm:text-base leading-relaxed text-stone-700">
                <span className="shrink-0 mt-0.5 w-5 h-5 rounded-full bg-red-100 text-red-800 text-xs font-bold flex items-center justify-center">✕</span>
                <span>{m}</span>
              </p>
            ))}
          </div>
        </SectionCard>

        {/* FAQ */}
        <SectionCard title="সচরাচর জিজ্ঞাসা">
          <FaqList faqs={HAJJ_HUB.faqs} />
        </SectionCard>

        {/* Related reading */}
        <div className="flex flex-wrap gap-3">
          <NavLink path="/bisoy-ayat-hadis/hoj" label="হজ সম্পর্কে আয়াত ও হাদীস →" onNavigateUrl={onNavigateUrl} />
          <NavLink path="/dua/soforer-dua" label="সফরের দোয়া →" onNavigateUrl={onNavigateUrl} />
          <NavLink path="/namaz-somoy" label="নামাজের সময় →" onNavigateUrl={onNavigateUrl} />
        </div>

        <p className="text-xs text-stone-500 leading-relaxed">
          এই গাইডের প্রতিটি দলিল যাচাই করা — কুরআনের আয়াতের সূরা ও আয়াত নম্বর এবং হাদীসের গ্রন্থ ও নম্বর নিশ্চিত না হলে তা এখানে রাখা হয়নি। হজ্জের তারিখ ও খরচ পরিবর্তনশীল — যাত্রার আগে লাইসেন্সপ্রাপ্ত এজেন্সি ও সরকারি ঘোষণা থেকে যাচাই করে নিন।
        </p>
      </div>
    </div>
  );
}
