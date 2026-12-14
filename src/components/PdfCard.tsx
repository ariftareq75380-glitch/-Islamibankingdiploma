import React, { useState, useEffect } from 'react';
import { 
  Download, 
  Eye, 
  Bookmark, 
  ExternalLink, 
  AlertCircle,
  Share2,
  Check,
  CheckCircle2
} from 'lucide-react';
import { PdfResource } from '../types';
import { hasRealPdf, hasRealPdfFile, hasRealDriveLink, resourceKeyForPdfUrl } from '../utils/pdfUtils';
import { StorageService } from '../services/storage';
import { toBengaliNumerals } from '../utils/dateUtils';

interface PdfCardProps {
  resource: PdfResource;
  onPreview: (resource: PdfResource) => void;
  onDownloadIncrement: (id: string) => void;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  lang: 'bn' | 'en';
  isCompleted?: boolean;
  onToggleComplete?: (id: string) => void;
}

export const PdfCard: React.FC<PdfCardProps> = ({
  resource,
  onPreview,
  onDownloadIncrement,
  isBookmarked,
  onToggleBookmark,
  lang,
  isCompleted = false,
  onToggleComplete
}) => {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Real download count from Supabase (null = counting tables not set up
  // yet, so the line stays hidden instead of showing a wrong number).
  const [downloadCount, setDownloadCount] = useState<number | null>(null);

  // Only the Code 106 model-answers entry has a real PDF behind it right
  // now. Every other bundled entry is a placeholder whose file has not
  // been uploaded yet — it must never offer a download or a preview.
  const isPlaceholder = !hasRealPdf(resource);

  // The shared count key for this PDF's real file. Only a real storage
  // file has one — placeholder entries and Drive-only entries get none,
  // so they never show or record a count.
  const downloadKey = !isPlaceholder && hasRealPdfFile(resource.pdfFileUrl)
    ? resourceKeyForPdfUrl(resource.pdfFileUrl)
    : null;

  // Load the count once, and refresh it whenever any entry point records
  // a download of this same PDF (library card, article page, modal,
  // cover preview — they all share the key).
  useEffect(() => {
    if (!downloadKey) return;
    let cancelled = false;
    const load = () => {
      StorageService.getPdfDownloadCount(downloadKey).then((count) => {
        if (!cancelled && count !== null) setDownloadCount(count);
      });
    };
    load();
    const onRecorded = (e: Event) => {
      const key = (e as CustomEvent<{ key?: string }>).detail?.key;
      if (key === downloadKey) load();
    };
    window.addEventListener('ikl:pdf-download-recorded', onRecorded);
    return () => {
      cancelled = true;
      window.removeEventListener('ikl:pdf-download-recorded', onRecorded);
    };
  }, [downloadKey]);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloadError(null);

    if (isPlaceholder) {
      setDownloadError(
        lang === 'bn'
          ? 'শীঘ্রই আসছে — এই নথির PDF ফাইলটি এখনো যোগ করা হয়নি।'
          : 'Coming soon — the PDF file for this document has not been uploaded yet.'
      );
      return;
    }

    onDownloadIncrement(resource.id);

    // Record one real download, fire-and-forget — the file must open
    // immediately, never wait for the recording. The same key is used
    // by the article page and the preview modal, so all of them count
    // together (one row per session per day; repeats don't inflate it).
    if (downloadKey) {
      StorageService.recordPdfDownload(downloadKey);
    }

    // Download the REAL PDF file — never a generated substitute.
    // A plain <a download> to a cross-origin Supabase URL is ignored by
    // browsers (the file just opens in a tab), so fetch it as a blob and
    // download from an object URL; if the fetch fails, fall back to
    // opening the file in a new tab so the reader still gets the PDF.
    if (hasRealPdfFile(resource.pdfFileUrl)) {
      const fileName = `${resource.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      try {
        const res = await fetch(resource.pdfFileUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      } catch {
        window.open(resource.pdfFileUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }

    if (hasRealDriveLink(resource.googleDriveUrl)) {
      window.open(resource.googleDriveUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    setDownloadError(
      lang === 'bn'
        ? 'এই রিসোর্সটির কোনো বৈধ ডাউনলোড লিঙ্ক বা ফাইল যুক্ত নেই।'
        : 'No valid download source or URL found for this resource.'
    );
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Share the PDF file itself, not the library page — a copied library
    // link opens the whole library; the PDF URL opens the book directly.
    const link = hasRealPdfFile(resource.pdfFileUrl)
      ? resource.pdfFileUrl
      : hasRealDriveLink(resource.googleDriveUrl)
        ? resource.googleDriveUrl!
        : window.location.href;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`brand-card rounded-xl border transition-all duration-200 p-3.5 sm:p-5 flex flex-col justify-between ${
      isCompleted 
        ? 'bg-emerald-50/40 border-emerald-300 shadow-2xs' 
        : 'bg-white border-stone-200 hover:border-[#047857]/50 hover:shadow-sm'
    }`}>
      <div>
        {/* Unboxed Metadata Header */}
        <div className="flex items-center justify-between gap-1.5 text-xs text-stone-500 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] sm:text-xs">
            <span className="font-bold text-[#123B32]">
              {lang === 'bn' ? resource.subjectBn : resource.subject}
            </span>
            <span aria-hidden="true" className="text-stone-300">·</span>
            <span className="text-stone-600 font-medium">{resource.examYear} {resource.examSession !== 'All' ? `(${resource.examSession})` : ''}</span>
            <span aria-hidden="true" className="text-stone-300">·</span>
            <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-100 text-stone-700">
              {resource.course}
            </span>
            <span aria-hidden="true" className="text-stone-300">·</span>
            <span className="text-[11px] text-stone-500">{resource.fileSize}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Mark as Completed / Read Tracker */}
            {onToggleComplete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleComplete(resource.id);
                }}
                aria-label={isCompleted ? (lang === 'bn' ? 'পড়া সম্পন্ন হয়েছে — আনমার্ক করুন' : 'Completed — click to unmark') : (lang === 'bn' ? 'পড়া সম্পন্ন হিসেবে চিহ্নিত করুন' : 'Mark as Read')}
                aria-pressed={isCompleted}
                title={isCompleted ? (lang === 'bn' ? 'পড়া সম্পন্ন হয়েছে (আনমার্ক করুন)' : 'Completed (Click to unmark)') : (lang === 'bn' ? 'পড়া সম্পন্ন হিসেবে চিহ্নিত করুন' : 'Mark as Read')}
                className={`p-1.5 rounded-md transition-colors flex items-center gap-1 text-[11px] font-medium ${
                  isCompleted 
                    ? 'text-[#047857] bg-emerald-100 font-semibold' 
                    : 'text-stone-400 hover:text-stone-700 hover:bg-stone-100'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${isCompleted ? 'text-[#047857]' : ''}`} />
                <span className="hidden sm:inline">
                  {isCompleted ? (lang === 'bn' ? 'পড়া শেষ' : 'Read') : (lang === 'bn' ? 'পড়া' : 'Mark')}
                </span>
              </button>
            )}

            {/* Bookmark Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleBookmark(resource.id);
              }}
              aria-label={isBookmarked ? (lang === 'bn' ? 'বুকমার্ক মুছুন' : 'Remove bookmark') : (lang === 'bn' ? 'বুকমার্ক করুন' : 'Bookmark this PDF')}
              aria-pressed={isBookmarked}
              title={isBookmarked ? (lang === 'bn' ? 'বুকমার্ক মুছুন' : 'Remove bookmark') : (lang === 'bn' ? 'বুকমার্ক করুন' : 'Bookmark this PDF')}
              className={`p-1.5 rounded-md transition-colors ${
                isBookmarked ? 'text-[#C8A96B] bg-amber-50/80 border border-[#C8A96B]/30' : 'text-stone-400 hover:text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#C8A96B] text-[#C8A96B]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Resource Title */}
        <h3 
          onClick={() => { if (!isPlaceholder) onPreview(resource); }}
          className={`text-sm sm:text-base font-bold text-stone-900 hover:text-[#047857] cursor-pointer transition-colors leading-snug mb-1 font-bengali ${isPlaceholder ? 'pointer-events-none' : ''}`}
        >
          {lang === 'bn' ? resource.titleBn : resource.title}
        </h3>

        {/* Badges: free for Part 1, coming-soon for entries without a file yet */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {resource.course === 'DIB-1' && (
            <p className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold w-fit">
              {lang === 'bn' ? 'সম্পূর্ণ বিনামূল্যে' : 'Completely Free'}
            </p>
          )}
          {isPlaceholder && (
            <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold w-fit">
              {lang === 'bn' ? 'শীঘ্রই আসছে — PDF যোগ করা হবে' : 'Coming soon — PDF will be added'}
            </p>
          )}
        </div>

        {/* Secondary Title */}
        <p className="text-[11px] text-stone-500 italic mb-2.5">
          {lang === 'bn' ? resource.title : resource.titleBn}
        </p>

        {/* Description */}
        <p className="text-xs text-stone-600 leading-relaxed mb-3 line-clamp-2 sm:line-clamp-3 font-bengali">
          {lang === 'bn' ? resource.descriptionBn : resource.description}
        </p>

        {/* High-yield exam topics preview */}
        {resource.keyTopics && resource.keyTopics.length > 0 && (
          <div className="mb-3 bg-[#F8FAF5] rounded-lg p-2.5 border border-stone-200/70 text-[11px] font-bengali">
            <span className="font-bold text-[#123B32] block mb-0.5">
              {lang === 'bn' ? 'পরীক্ষার প্রধান টপিক:' : 'Key Exam Topics:'}
            </span>
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-stone-600">
              {resource.keyTopics.slice(0, 3).map((topic, i) => (
                <span key={i} className="inline-flex items-center">
                  <span className="text-[#047857] mr-1">•</span>
                  {topic}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Error notification if broken link */}
        {downloadError && (
          <div className="mb-2.5 p-2 bg-red-50 text-red-700 text-xs rounded-md flex items-center gap-1.5 border border-red-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-600" />
            <span>{downloadError}</span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="pt-3 border-t border-stone-100 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-[11px] text-stone-500">
          {/* Real download count (hidden until counting is set up) */}
          {downloadCount !== null && downloadKey ? (
            <span className="flex items-center gap-1 text-stone-500">
              <Download className="w-3 h-3 text-emerald-700" />
              <span>
                {lang === 'bn'
                  ? `${toBengaliNumerals(downloadCount)} বার ডাউনলোড হয়েছে`
                  : `${downloadCount} downloads`}
              </span>
            </span>
          ) : (
            <span />
          )}
          <button
            onClick={handleCopyLink}
            aria-label={lang === 'bn' ? 'PDF-এর লিংক কপি করুন' : 'Copy the PDF link'}
            className="flex items-center gap-1 hover:text-[#047857] text-stone-500 transition-colors"
            title={lang === 'bn' ? 'PDF-এর লিংক কপি করুন' : 'Copy the PDF link'}
          >
            {copied ? <Check className="w-3 h-3 text-[#047857]" /> : <Share2 className="w-3 h-3" />}
            <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'শেয়ার' : 'Share')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Preview Button — disabled until the real PDF is uploaded */}
          <button
            onClick={() => { if (!isPlaceholder) onPreview(resource); }}
            disabled={isPlaceholder}
            title={isPlaceholder ? (lang === 'bn' ? 'শীঘ্রই আসছে — PDF যোগ করা হবে' : 'Coming soon — PDF will be added') : undefined}
            className={`flex-1 py-1.5 sm:py-2 px-2.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 ${
              isPlaceholder
                ? 'text-stone-400 bg-stone-100 border border-stone-200 cursor-not-allowed'
                : 'text-[#123B32] bg-[#F4F6F0] hover:bg-emerald-50 border border-emerald-200/90'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isPlaceholder ? (lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon') : (lang === 'bn' ? 'প্রিভিউ' : 'Quick Preview')}</span>
          </button>

          {/* Download Button — disabled until the real PDF is uploaded */}
          <button
            onClick={handleDownload}
            disabled={isPlaceholder}
            title={isPlaceholder ? (lang === 'bn' ? 'শীঘ্রই আসছে — PDF যোগ করা হবে' : 'Coming soon — PDF will be added') : undefined}
            className={`flex-1 py-1.5 sm:py-2 px-2.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 shadow-2xs ${
              isPlaceholder
                ? 'text-stone-400 bg-stone-200 cursor-not-allowed'
                : 'text-white bg-[#047857] hover:bg-[#065f46] active:scale-95'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isPlaceholder ? (lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon') : (lang === 'bn' ? 'ডাউনলোড' : 'Download')}</span>
          </button>
        </div>

        {/* Optional Google Drive indicator if a REAL Drive link is present */}
        {hasRealDriveLink(resource.googleDriveUrl) && (
          <div className="flex items-center justify-end text-[10px] text-stone-500">
            <a 
              href={resource.googleDriveUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="hover:text-[#047857] inline-flex items-center gap-1 underline underline-offset-2"
            >
              <span>{lang === 'bn' ? 'গুগল ড্রাইভ ব্যাকআপ লিঙ্ক' : 'Google Drive Mirror'}</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
