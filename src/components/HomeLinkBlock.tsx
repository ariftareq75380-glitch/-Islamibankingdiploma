import React from 'react';
import { ChevronRight, Link2 } from 'lucide-react';
import relatedLinksData from '../data/relatedLinks.json';

// Homepage "আরও দেখুন" link block (internal linking for SEO): real
// <a href> anchors to pages stuck in "Discovered – currently not indexed"
// (the 4 unindexed articles + FAQ + mock test). The same links are served
// to Googlebot in api/og.js buildHomeBody. Links come from
// src/data/relatedLinks.json (homeLinks) — edit the JSON, not this file.
export const HomeLinkBlock: React.FC<{ lang: 'bn' | 'en' }> = ({ lang }) => {
  const links = relatedLinksData.homeLinks as {
    url: string;
    labelBn: string;
    labelEn: string;
  }[];
  if (!links || links.length === 0) return null;
  return (
    <section className="mt-8 p-5 rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-br from-emerald-50 via-white to-amber-50 shadow-xs">
      <h2 className="text-base font-bold text-[#14532D] flex items-center gap-2 font-bengali">
        <Link2 className="w-5 h-5 text-[#D4AF37]" />
        <span>{lang === 'bn' ? 'আরও দেখুন' : 'See also'}</span>
      </h2>
      <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
        {links.map((link) => (
          <li key={link.url}>
            <a
              href={link.url}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-600 hover:underline"
            >
              <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span>{lang === 'bn' ? link.labelBn : link.labelEn}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};
