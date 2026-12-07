import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, FileText, GraduationCap, HelpCircle, Library, ListChecks } from 'lucide-react';
import { Article, PdfResource } from '../types';
import {
  getSubjectByCode,
  subjectQuestionBankArticles,
  subjectModelAnswerArticles,
  subjectGuideArticles,
  DIPLOMA_GUIDE_SLUG,
} from '../data/subjects';
import {
  getBookBadges,
  getBookDescriptor,
  bookLanguageLabel,
  bookTypeLabel,
} from '../data/bookDescriptors';
import { getSubjectFaqs } from '../data/subjectFaqs';
import { hasRealPdfFile } from '../utils/pdfUtils';
import { toBengaliNumerals } from '../utils/dateUtils';
import { updateSEOMetadata } from '../utils/seo';

interface SubjectHubPageProps {
  code: string;
  articles: Article[];
  resources: PdfResource[];
  onOpenArticle: (article: Article, returnPath?: string) => void;
  onNavigateUrl: (path: string) => void;
  lang: 'bn' | 'en';
}

// Exam pattern — the same for every DIB paper (verified: Nov 2026 Code 106
// paper header and the published Banking Diploma Guide). Rendered as a
// table in the guide articles' own style: green header, bordered cells.
const EXAM_PATTERN_ROWS: [string, string][] = [
  ['সময়', '৩ ঘণ্টা'],
  ['পূর্ণমান', '১০০'],
  ['পাস নম্বর', '৪৫'],
  ['বড় প্রশ্ন', '৮টির মধ্যে যেকোনো ৫টি'],
  ['শর্ট নোট', '৮টির মধ্যে যেকোনো ৫টি, প্রতিটি ৪ নম্বর'],
];

// One hub book row: title + language/type badges + one-line contents.
// The language badge is the most prominent differentiator — solid gold
// for English, solid green for Bengali — so the Bn + En versions sitting
// side by side in box 2 can never be mistaken for each other.
// Badges derive from the slug (getBookBadges), never from title text.
const HubBookItem: React.FC<{
  art: Article;
  icon: React.ReactNode;
  lang: 'bn' | 'en';
  showDate?: boolean;
  // The syllabus box is labelled by its own heading, so the type chip
  // ("গাইড") on the site-wide Diploma Guide is dropped there (user order
  // 7 Dec 2026) — the item is the syllabus, not a guide book.
  hideTypeBadge?: boolean;
  onOpenArticle: (article: Article, returnPath?: string) => void;
  returnPath: string;
}> = ({ art, icon, lang, showDate, hideTypeBadge, onOpenArticle, returnPath }) => {
  const badges = getBookBadges(art.slug);
  const descriptor = getBookDescriptor(art, lang);
  const title = lang === 'bn' ? art.titleBn || art.title : art.title || art.titleBn;
  const langBadgeClass =
    badges.language === 'en' ? 'bg-[#D4AF37] text-[#14532D]' : 'bg-[#14532D] text-white';
  return (
    <li>
      <button
        onClick={() => onOpenArticle(art, returnPath)}
        className="w-full text-left flex items-start gap-2.5 group cursor-pointer"
      >
        <span className="shrink-0 mt-0.5">{icon}</span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-stone-900 group-hover:text-[#047857] leading-snug">
            {title}
          </span>
          <span className="flex flex-wrap gap-1 mt-1">
            <span
              className={`inline-block text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full ${langBadgeClass}`}
            >
              {bookLanguageLabel(badges.language, lang)}
            </span>
            {!hideTypeBadge && (
              <span className="inline-block text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                {bookTypeLabel(badges.type, lang)}
              </span>
            )}
          </span>
          {descriptor && (
            <span className="block text-[11px] text-stone-500 mt-1 leading-relaxed">{descriptor}</span>
          )}
          {showDate && (art.publishedAt || art.publishedDate) && (
            <span className="block text-[11px] text-stone-500 mt-0.5">
              {art.publishedAt || art.publishedDate}
            </span>
          )}
        </span>
      </button>
    </li>
  );
};

// Subject hub page: /subject/101 ... /subject/206. Lists the subject's
// five items, each exactly once — (1) past years' question papers,
// (2) repeated-question model answers (Bengali + English), (3) the
// topic-wise complete guide, (4) the syllabus (the site-wide Diploma
// Guide), (5) the PDF library — then the exam-pattern table
// FAQs are also injected as FAQPage JSON-LD (via updateSEOMetadata, the
// same mechanism as the /faq page) so Google can show them as rich
// results. Subjects with no published content show the "শীঘ্রই আসছে"
// empty state in each box instead of invented links.
export const SubjectHubPage: React.FC<SubjectHubPageProps> = ({
  code,
  articles,
  resources,
  onOpenArticle,
  onNavigateUrl,
  lang
}) => {
  const subject = getSubjectByCode(code);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const faqs = getSubjectFaqs(code);

  // The hub owns its SEO (title, canonical, breadcrumbs, FAQPage JSON-LD)
  // so the FAQ markup stays in sync whenever the hub is shown — including
  // when the reader returns here from an article with the back button.
  useEffect(() => {
    if (!subject) return;
    updateSEOMetadata({
      title: `কোড ${code} — ${subject.nameBn} | ইসলামী ব্যাংকিং ডিপ্লোমা`,
      description: `DIB Part ${subject.part} কোড ${code} (${subject.nameEn}) — বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর, টপিক-ভিত্তিক গাইড ও সিলেবাস। পরীক্ষা ৩ ঘণ্টা, পূর্ণমান ১০০, পাস নম্বর ৪৫।`,
      canonicalPath: `/subject/${code}`,
      breadcrumbs: [
        { name: 'হোম', url: '/' },
        { name: `কোড ${code} — ${subject.nameBn}`, url: `/subject/${code}` },
      ],
      faq: faqs.map((f) => ({ question: f.question, answer: f.answer })),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [code]);

  if (!subject) return null;

  const questionBanks = subjectQuestionBankArticles(articles, code);
  const modelAnswers = subjectModelAnswerArticles(articles, code);
  const guides = subjectGuideArticles(articles, code);
  const diplomaGuide = articles.find((a) => a.slug === DIPLOMA_GUIDE_SLUG);
  // PDFs for THIS subject only (subject name or the code in the title) —
  // the old library-wide count told a 102 student the library had 12 PDFs
  // "for them" when 102 had none. When this subject has no PDF yet, say
  // so plainly and give the honest library-wide total instead.
  const subjectPdfCount = resources.filter((r) => {
    if (!hasRealPdfFile(r.pdfFileUrl)) return false;
    if (r.subject === subject.nameEn || r.subjectBn === subject.nameBn) return true;
    const hay = `${r.subject} ${r.subjectBn} ${r.title} ${r.titleBn}`;
    return hay.includes(code) || hay.includes(toBengaliNumerals(code));
  }).length;
  const realPdfCount = resources.filter((r) => hasRealPdfFile(r.pdfFileUrl)).length;
  const returnPath = `/subject/${code}`;

  const soonNote = (text: string) => (
    <p className="text-xs sm:text-sm text-stone-500 font-bengali leading-relaxed">{text}</p>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 font-bengali">
      {/* Back to all subjects — and scroll to the subject cards, not the hero */}
      <button
        onClick={() => {
          onNavigateUrl('/');
          setTimeout(() => {
            document.getElementById('subjects')?.scrollIntoView({ behavior: 'smooth' });
          }, 150);
        }}
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#047857] hover:text-[#14532D] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{lang === 'bn' ? '← সব সাবজেক্টে ফিরুন' : 'Back to all subjects'}</span>
      </button>

      {/* Header */}
      <div className="flex items-start gap-4 mb-2">
        <span className="shrink-0 w-16 h-16 rounded-2xl bg-[#14532D] text-white flex items-center justify-center text-2xl font-bold border-b-4 border-[#D4AF37]">
          {toBengaliNumerals(subject.code)}
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">
            {lang === 'bn' ? subject.nameBn : subject.nameEn}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            {lang === 'bn' ? subject.nameEn : subject.nameBn}
            {' · '}
            {lang === 'bn' ? `DIB Part ${toBengaliNumerals(subject.part)}` : `DIB Part ${subject.part}`}
          </p>
        </div>
      </div>
      <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-8">
        {lang === 'bn'
          ? `কোড ${toBengaliNumerals(subject.code)} — ${subject.nameBn}: বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর, টপিক-ভিত্তিক গাইড ও সিলেবাস — সব এক জায়গায়।`
          : `Code ${subject.code} — ${subject.nameEn}: past question papers, repeated-question answers, syllabus and the topic-wise guide — all in one place.`}
      </p>

      {/* 5 boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
        {/* 1. Past years' question papers — one item, shown here only */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] shrink-0" />
            <span>{lang === 'bn' ? 'বিগত সালের প্রশ্ন' : 'Past Question Papers'}</span>
          </h2>
          {questionBanks.length > 0 ? (
            <ul className="space-y-2.5">
              {questionBanks.map((art) => (
                <HubBookItem
                  key={art.id}
                  art={art}
                  icon={<FileText className="w-4 h-4 text-[#b3402e]" />}
                  lang={lang}
                  showDate
                  onOpenArticle={onOpenArticle}
                  returnPath={returnPath}
                />
              ))}
            </ul>
          ) : (
            soonNote(lang === 'bn' ? 'শীঘ্রই আসছে — এই সাবজেক্টের বিগত সালের প্রশ্নপত্র এখনো তৈরি হয়নি।' : 'Coming soon — past question papers for this subject are not ready yet.')
          )}
        </section>

        {/* 2. Repeated questions' answers — Bengali and English together, shown here only */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] shrink-0" />
            <span>{lang === 'bn' ? 'রিপিট প্রশ্নের উত্তর' : 'Repeated Questions & Answers'}</span>
          </h2>
          {modelAnswers.length > 0 ? (
            <ul className="space-y-2.5">
              {modelAnswers.map((art) => (
                <HubBookItem
                  key={art.id}
                  art={art}
                  icon={<ListChecks className="w-4 h-4 text-[#047857]" />}
                  lang={lang}
                  onOpenArticle={onOpenArticle}
                  returnPath={returnPath}
                />
              ))}
            </ul>
          ) : (
            soonNote(lang === 'bn' ? 'শীঘ্রই আসছে — রিপিট প্রশ্নের উত্তর এখনো তৈরি হয়নি।' : 'Coming soon — repeated-question answers are not ready yet.')
          )}
        </section>

        {/* 3. Guide — the subject's topic-wise complete guide (Bengali only), shown here only */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] shrink-0" />
            <span>{lang === 'bn' ? 'গাইড' : 'Guide'}</span>
          </h2>
          {guides.length > 0 ? (
            <ul className="space-y-2.5">
              {guides.map((g) => (
                <HubBookItem
                  key={g.id}
                  art={g}
                  icon={<GraduationCap className="w-4 h-4 text-[#047857]" />}
                  lang={lang}
                  onOpenArticle={onOpenArticle}
                  returnPath={returnPath}
                />
              ))}
            </ul>
          ) : (
            soonNote(lang === 'bn' ? 'শীঘ্রই আসছে — এই সাবজেক্টের টপিক-ভিত্তিক গাইড এখনো তৈরি হয়নি।' : 'Coming soon — the topic-wise guide for this subject is not ready yet.')
          )}
        </section>

        {/* 4. Syllabus — the site-wide Diploma Guide only (it lists every subject's syllabus and exam pattern) */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] shrink-0" />
            <span>{lang === 'bn' ? 'সিলেবাস' : 'Syllabus'}</span>
          </h2>
          {diplomaGuide ? (
            <ul className="space-y-2.5">
              <HubBookItem
                key={diplomaGuide.id}
                art={diplomaGuide}
                icon={<GraduationCap className="w-4 h-4 text-[#047857]" />}
                lang={lang}
                hideTypeBadge
                onOpenArticle={onOpenArticle}
                returnPath={returnPath}
              />
            </ul>
          ) : (
            soonNote(lang === 'bn' ? 'শীঘ্রই আসছে।' : 'Coming soon.')
          )}
        </section>

        {/* 5. PDF library */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] shrink-0" />
            <span>{lang === 'bn' ? 'PDF লাইব্রেরি' : 'PDF Library'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {subjectPdfCount > 0
              ? (lang === 'bn'
                ? `এই সাবজেক্টের ${toBengaliNumerals(subjectPdfCount)}টি ফ্রি PDF আছে — বই ও নোট এক জায়গায়।`
                : `This subject has ${subjectPdfCount} free PDFs — books and notes in one place.`)
              : (lang === 'bn'
                ? `এই সাবজেক্টের PDF এখনো আসেনি — পুরো লাইব্রেরিতে মোট ${toBengaliNumerals(realPdfCount)}টি ফ্রি PDF আছে।`
                : `No PDF for this subject yet — the full library holds ${realPdfCount} free PDFs.`)}
          </p>
          <button
            onClick={() => onNavigateUrl('/pdf-library')}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14532D] hover:bg-[#0b3d20] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            <Library className="w-4 h-4" />
            <span>{lang === 'bn' ? 'PDF লাইব্রেরি দেখুন' : 'Open PDF Library'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>

      {/* Exam-pattern table */}
      <section className="mb-10">
        <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mb-4">
          {lang === 'bn' ? 'পরীক্ষার ধরন' : 'Exam Pattern'}
        </h2>
        <div className="overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full border-collapse text-sm bg-white">
            <thead>
              <tr className="bg-[#14532D] text-white">
                <th className="border border-stone-300 px-3 py-2 text-left font-bold">{lang === 'bn' ? 'বিষয়' : 'Item'}</th>
                <th className="border border-stone-300 px-3 py-2 text-left font-bold">{lang === 'bn' ? 'বিবরণ' : 'Details'}</th>
              </tr>
            </thead>
            <tbody>
              {EXAM_PATTERN_ROWS.map(([label, value]) => (
                <tr key={label} className="even:bg-stone-50">
                  <td className="border border-stone-300 px-3 py-2 font-semibold text-stone-800">{label}</td>
                  <td className="border border-stone-300 px-3 py-2 text-stone-700">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQs — visible accordion + FAQPage JSON-LD (set in the useEffect above) */}
      {faqs.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-4">
            <HelpCircle className="w-5 h-5 text-[#047857]" />
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900">
              {lang === 'bn' ? 'সচরাচর জিজ্ঞাসা' : 'Frequently Asked Questions'}
            </h2>
          </div>
          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-stone-50/60 transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="flex items-start gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {toBengaliNumerals(idx + 1)}
                      </span>
                      <span className="font-bold text-stone-900 text-sm sm:text-base leading-snug">
                        {faq.question}
                      </span>
                    </span>
                    <ChevronDown className={`w-5 h-5 shrink-0 transition-transform ${isOpen ? 'rotate-180 text-emerald-700' : 'text-stone-400'}`} />
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 border-t border-stone-100 bg-stone-50/40 text-xs sm:text-sm text-stone-700 leading-relaxed pl-12 sm:pl-14">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
