import React from 'react';
import { ArrowRight, FileText } from 'lucide-react';
import { PdfResource } from '../types';
import { hasRealPdfFile } from '../utils/pdfUtils';
import { gregorianDateParts, toBengaliNumerals } from '../utils/dateUtils';

interface PdfLibraryStripProps {
  resources: PdfResource[];
  onPreviewResource: (resource: PdfResource) => void;
  onNavigateUrl: (path: string) => void;
  lang: 'bn' | 'en';
}

// Homepage "PDF লাইব্রেরি থেকে" strip — the 5 most recently published
// real (downloadable) PDFs from the library. Rows open the PDF preview
// modal; the header link goes to the full library. Placeholder rows
// (W3C dummy PDFs) are never shown — hasRealPdfFile filters them out.
export const PdfLibraryStrip: React.FC<PdfLibraryStripProps> = ({
  resources,
  onPreviewResource,
  onNavigateUrl,
  lang
}) => {
  const rows = React.useMemo(() => {
    return resources
      .filter((r) => hasRealPdfFile(r.pdfFileUrl))
      .sort((a, b) => {
        const dateA = a.publicationDate || '';
        const dateB = b.publicationDate || '';
        if (dateB !== dateA) return dateB.localeCompare(dateA);
        return (b.pageCount || 0) - (a.pageCount || 0);
      })
      .slice(0, 5);
  }, [resources]);

  if (rows.length === 0) return null;

  return (
    <section className="py-8 sm:py-10 bg-[#F8FAF5] border-b border-stone-200 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-5 gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-stone-900 font-bengali">
              {lang === 'bn' ? 'PDF লাইব্রেরি থেকে' : 'From the PDF Library'}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed font-bengali">
              {lang === 'bn'
                ? 'ডাউনলোডযোগ্য বই ও নোট — পুরো তালিকা PDF লাইব্রেরি পাতায়।'
                : 'Downloadable books and notes — the full list is on the PDF Library page.'}
            </p>
          </div>
          <a
            href="/pdf-library"
            onClick={(e) => {
              e.preventDefault();
              onNavigateUrl('/pdf-library');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-xs sm:text-sm font-semibold text-[#047857] shadow-xs hover:shadow-sm transition-all w-fit cursor-pointer shrink-0"
          >
            <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden divide-y divide-stone-100">
          {rows.map((res) => {
            const parts = gregorianDateParts(res.publicationDate);
            return (
              <button
                key={res.id}
                onClick={() => onPreviewResource(res)}
                className="w-full text-left flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 hover:bg-emerald-50/50 transition-colors cursor-pointer group"
              >
                <span className="shrink-0 w-10 h-10 rounded-lg bg-[#b3402e]/10 text-[#b3402e] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm sm:text-base font-bold text-stone-900 group-hover:text-[#047857] transition-colors leading-snug truncate">
                    {lang === 'bn' ? (res.titleBn || res.title) : (res.title || res.titleBn)}
                  </span>
                  <span className="block text-[11px] text-stone-500 mt-0.5">
                    {res.pageCount ? `${toBengaliNumerals(res.pageCount)} ${lang === 'bn' ? 'পৃষ্ঠা' : 'pages'}` : ''}
                    {res.pageCount && parts ? ' · ' : ''}
                    {parts ? `${parts.day} ${parts.monthBn} ${parts.year}` : ''}
                  </span>
                </span>
                <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#14532D] text-white group-hover:bg-[#0b3d20] transition-colors">
                  {lang === 'bn' ? 'প্রিভিউ দেখুন' : 'Preview'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
