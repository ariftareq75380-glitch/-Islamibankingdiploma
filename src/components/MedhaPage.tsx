import React, { useEffect, useState } from 'react';
import { Download, BookOpen, FileText, HelpCircle, ChevronRight, Sparkles } from 'lucide-react';
import {
  MEDHA_BOOKS,
  MedhaBook,
  getMedhaBookBySlug,
  medhaCoverUrl,
  medhaDownloadUrl,
} from '../data/medhaBooks';
import { StorageService } from '../services/storage';
import { toBengaliNumerals } from '../utils/dateUtils';

// মেধা সিরিজ — /medha hub + /medha/:slug book pages (12 Dec 2026).
// Books are free PDFs hosted on Google Drive (anyone-with-link);
// download counting reuses the site PDF counter (resource_downloads,
// key = PDF file name, same as PdfCard). New book = one entry in
// src/data/medhaBooks.json.

interface MedhaPageProps {
  slug: string | null;
  lang: 'bn' | 'en';
  onNavigateUrl: (path: string) => void;
}

const bn = (n: number) => toBengaliNumerals(n.toLocaleString('en-US'));

function useDownloadCount(fileName: string): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!fileName) return;
    let cancelled = false;
    const load = () => {
      StorageService.getPdfDownloadCount(fileName).then((c) => {
        if (!cancelled && c !== null) setCount(c);
      });
    };
    load();
    const onRecorded = (e: Event) => {
      const key = (e as CustomEvent<{ key?: string }>).detail?.key;
      if (key === fileName) load();
    };
    window.addEventListener('ikl:pdf-download-recorded', onRecorded);
    return () => {
      cancelled = true;
      window.removeEventListener('ikl:pdf-download-recorded', onRecorded);
    };
  }, [fileName]);
  return count;
}

const DownloadButton: React.FC<{ book: MedhaBook; big?: boolean; count?: number | null }> = ({ book, big, count: countProp }) => {
  const fetched = useDownloadCount(countProp === undefined ? book.fileName : '');
  const count = countProp === undefined ? fetched : countProp;
  return (
    <div>
      <a
        href={medhaDownloadUrl(book)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => StorageService.recordPdfDownload(book.fileName)}
        className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#123B32] hover:bg-[#047857] text-white font-bold shadow-sm transition-colors ${
          big ? 'min-h-[52px] px-8 text-base w-full sm:w-auto' : 'min-h-[44px] px-5 text-sm w-full'
        }`}
      >
        <Download className="w-4 h-4" />
        ফ্রি ডাউনলোড করুন
      </a>
      {count !== null && count > 0 && (
        <p className="text-center text-[11px] text-stone-500 mt-1.5">
          {bn(count)} বার ডাউনলোড হয়েছে
        </p>
      )}
    </div>
  );
};

const BookCard: React.FC<{ book: MedhaBook; onNavigateUrl: (path: string) => void; eager?: boolean; count?: number | null }> = ({
  book,
  onNavigateUrl,
  eager,
  count,
}) => (
  <article className="bg-gradient-to-b from-white to-amber-50 border-2 border-[#C8A96B] rounded-2xl shadow-sm overflow-hidden flex flex-col">
    <button
      onClick={() => onNavigateUrl(`/medha/${book.slug}`)}
      className="block cursor-pointer text-left"
      aria-label={book.titleBn}
    >
      <img
        src={medhaCoverUrl(book)}
        alt={`${book.titleBn} বইয়ের কাভার`}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
        className="w-full aspect-[1240/1754] object-cover bg-emerald-50"
      />
    </button>
    <div className="p-4 flex flex-col gap-2 grow">
      <h3 className="text-base font-bold text-[#123B32] leading-tight">{book.titleBn}</h3>
      <p className="text-[11px] font-semibold text-[#047857] leading-snug">
        বিসিএস • এনটিআরসিএ • প্রাইমারি প্রস্তুতি — প্রশ্ন, উত্তর ও ব্যাখ্যা
      </p>
      <p className="text-xs text-stone-500 flex flex-wrap gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1">
          <FileText className="w-3.5 h-3.5" /> {bn(book.pages)} পৃষ্ঠা
        </span>
        <span className="inline-flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5" /> {bn(book.questions)} প্রশ্ন
        </span>
        <span>{bn(book.sizeMb)} MB</span>
      </p>
      <p className="text-xs text-stone-600 leading-relaxed grow">{book.descriptionBn}</p>
      <DownloadButton book={book} count={count} />
    </div>
  </article>
);

export const MedhaPage: React.FC<MedhaPageProps> = ({ slug, onNavigateUrl }) => {
  const book = slug ? getMedhaBookBySlug(slug) : undefined;
  const totalQuestions = MEDHA_BOOKS.reduce((s, b) => s + b.questions, 0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let cancelled = false;
    const load = () => StorageService.getPdfDownloadCounts(MEDHA_BOOKS.map((b) => b.fileName))
      .then((c) => { if (!cancelled) setCounts(c); });
    load();
    window.addEventListener('ikl:pdf-download-recorded', load);
    return () => { cancelled = true; window.removeEventListener('ikl:pdf-download-recorded', load); };
  }, []);

  if (slug && book) {
    const others = MEDHA_BOOKS.filter((b) => b.slug !== book.slug);
    return (
      <section className="px-4 py-6 font-bengali">
        <div className="max-w-5xl mx-auto">
          <nav className="text-xs text-stone-500 mb-4 flex items-center gap-1 flex-wrap">
            <button onClick={() => onNavigateUrl('/')} className="hover:text-[#047857] cursor-pointer">হোম</button>
            <ChevronRight className="w-3.5 h-3.5" />
            <button onClick={() => onNavigateUrl('/medha')} className="hover:text-[#047857] cursor-pointer">মেধা সিরিজ</button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#123B32] font-semibold">{book.subjectBn}</span>
          </nav>
          <div className="bg-gradient-to-br from-amber-50 via-[#FCF8E9] to-emerald-50 border border-[#E7D9A8] rounded-3xl shadow-sm p-5 sm:p-8">
            <div className="flex flex-col sm:flex-row gap-6">
              <img
                src={medhaCoverUrl(book)}
                alt={`${book.titleBn} বইয়ের কাভার`}
                fetchPriority="high"
                className="w-48 sm:w-60 mx-auto sm:mx-0 rounded-xl shadow-md aspect-[1240/1754] object-cover bg-white"
              />
              <div className="grow">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#F5E6B8] border border-[#E3C878] text-[#123B32] rounded-full px-2.5 py-1">
                  <Sparkles className="w-3.5 h-3.5" /> সম্পূর্ণ বিনামূল্যে
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#123B32] mt-3 leading-tight">
                  {book.titleBn}
                </h1>
                <p className="text-sm text-stone-600 mt-2 leading-relaxed">{book.descriptionBn}</p>
                <ul className="text-sm text-stone-700 mt-4 space-y-1.5">
                  <li>• বিষয়ভিত্তিক সাজানো প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যা</li>
                  <li>• প্রতিটি প্রশ্নে কোন পরীক্ষায়, কোন সালে এসেছে তা উল্লেখ আছে</li>
                  <li>• বিসিএস, এনটিআরসিএ, প্রাইমারিসহ সরকারি নিয়োগ পরীক্ষার জন্য</li>
                  <li>• {bn(book.pages)} পৃষ্ঠা · {bn(book.questions)}টি প্রশ্ন · PDF ({bn(book.sizeMb)} MB)</li>
                </ul>
                <div className="mt-6">
                  <DownloadButton book={book} big />
                </div>
              </div>
            </div>
          </div>
          <h2 className="text-lg font-bold text-[#123B32] mt-10 mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#047857]" /> মেধা সিরিজের অন্য বই
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {others.map((b) => (
              <BookCard key={b.slug} book={b} onNavigateUrl={onNavigateUrl} count={counts[b.fileName] ?? null} />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 py-6 font-bengali">
      <div className="max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-[#123B32] to-[#047857] rounded-3xl shadow-sm px-5 py-8 sm:px-10 text-center">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#F5E6B8] text-[#123B32] rounded-full px-3 py-1">
            <Sparkles className="w-3.5 h-3.5" /> সম্পূর্ণ বিনামূল্যে
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mt-3">মেধা সিরিজ</h1>
          <p className="text-sm sm:text-base text-emerald-50 mt-2 max-w-2xl mx-auto leading-relaxed">
            বিসিএস, এনটিআরসিএ, প্রাইমারিসহ সরকারি নিয়োগ পরীক্ষার বিষয়ভিত্তিক প্রশ্ন, উত্তর ও
            বিস্তারিত ব্যাখ্যার {bn(MEDHA_BOOKS.length)}টি বই — মোট {bn(totalQuestions)}টি প্রশ্ন,
            প্রতিটিতে পরীক্ষা ও সাল উল্লেখসহ। সব বই ফ্রি ডাউনলোড করুন।
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mt-6">
          {MEDHA_BOOKS.map((b, i) => (
            <BookCard key={b.slug} book={b} onNavigateUrl={onNavigateUrl} eager={i < 2} count={counts[b.fileName] ?? null} />
          ))}
        </div>
        <p className="text-center text-xs text-stone-500 mt-8">
          মেধা সিরিজের আরও বই শীঘ্রই আসছে। নতুন বইয়ের খবর পেতে পেইজটি ফলো করে রাখুন।
        </p>
      </div>
    </section>
  );
};
