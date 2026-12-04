import React from 'react';

// Article loading skeleton (PERF-1/PERF-2). Renders in place of the
// article view while a deep-link single-article fetch is in flight, so
// the first paint already has the article's shape: breadcrumb, cover
// (256px mobile / 320px desktop), author toolbar, summary box and body
// lines. The footer therefore starts below the fold and does not jump
// ~1000px when the real article lands (the single 0.54 CLS shift the
// audit measured). Grey bars only — no cover image, no stale text, so
// nothing wrong can flash before live data arrives.

const bar = (className: string) => (
  <div aria-hidden="true" className={`rounded bg-stone-200 ${className}`} />
);

export const ArticleBodySkeleton: React.FC = () => (
  <div aria-hidden="true" className="space-y-3">
    <div className="h-6 w-1/2 rounded bg-stone-200" />
    <div className="h-4 w-full rounded bg-stone-200" />
    <div className="h-4 w-full rounded bg-stone-200" />
    <div className="h-4 w-11/12 rounded bg-stone-200" />
    <div className="h-4 w-full rounded bg-stone-200" />
    <div className="h-4 w-4/5 rounded bg-stone-200" />
    <div className="h-6 w-2/5 rounded bg-stone-200 pt-2" />
    <div className="h-4 w-full rounded bg-stone-200" />
    <div className="h-4 w-full rounded bg-stone-200" />
    <div className="h-4 w-10/12 rounded bg-stone-200" />
    <div className="h-4 w-full rounded bg-stone-200" />
    <div className="h-4 w-3/5 rounded bg-stone-200" />
  </div>
);

export const ArticleDetailSkeleton: React.FC = () => (
  <div
    className="max-w-4xl mx-auto px-4 sm:px-6 py-8 font-bengali animate-pulse"
    role="status"
    aria-label="আর্টিকেল লোড হচ্ছে"
  >
    <span className="sr-only">আর্টিকেল লোড হচ্ছে…</span>

    {/* 1. Breadcrumb */}
    <div className="flex items-center gap-1.5 mb-4" aria-hidden="true">
      {bar('h-3 w-10')}
      {bar('h-3 w-24')}
      {bar('h-3 w-32')}
    </div>

    {/* 3. Hero / cover — same footprint as the real cover
        (h-64 mobile / h-80 desktop) with the title lines where the
        real H1 sits, so the swap to the real hero does not shift. */}
    <div className="relative rounded-2xl overflow-hidden mb-6 bg-stone-200 h-64 sm:h-80">
      <div className="absolute bottom-5 left-5 right-5" aria-hidden="true">
        <div className="h-6 w-28 rounded-full bg-stone-300 mb-2" />
        <div className="h-7 sm:h-8 w-11/12 rounded bg-stone-300 mb-2" />
        <div className="h-7 sm:h-8 w-2/3 rounded bg-stone-300" />
      </div>
    </div>

    {/* 5. Author byline & reading-tools toolbar */}
    <div
      className="flex flex-wrap items-center justify-between gap-4 py-4 mb-6 bg-white p-4 rounded-xl border border-stone-100"
      aria-hidden="true"
    >
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-stone-200" />
        <div className="space-y-2">
          <div className="h-4 w-28 rounded bg-stone-200" />
          <div className="h-3 w-20 rounded bg-stone-200" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-8 w-24 rounded-lg bg-stone-200" />
        <div className="h-8 w-16 rounded-lg bg-stone-200" />
      </div>
    </div>

    {/* 6. Summary callout box */}
    <div
      className="p-4 bg-stone-100 border-l-4 border-stone-200 rounded-r-xl mb-6 space-y-2"
      aria-hidden="true"
    >
      <div className="h-4 w-56 rounded bg-stone-200" />
      <div className="h-4 w-full rounded bg-stone-200" />
      <div className="h-4 w-11/12 rounded bg-stone-200" />
    </div>

    {/* 7. Body card */}
    <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200">
      <ArticleBodySkeleton />
    </div>
  </div>
);
