// Hub book badges + one-line descriptors — the "which book is which" labels
// for the subject hub cards (src/components/SubjectHubPage.tsx) and the
// crawler prerender (api/og.js buildSubjectHubBody, via server-data/subjectHubs.js).
//
// Why this file exists: on a hub, the Bengali + English versions of a book
// sit side by side with near-identical titles (e.g. /subject/106 box 2
// lists four "মডেল উত্তর" books), and nothing on the card said which
// language it is, what type of book it is, or what is inside. Every hub
// book card now carries a language badge + a type badge + a one-line
// contents descriptor, derived from the SLUG — never from title text alone.
//
// Sourcing rule (never invent a number): descriptor counts come from the
// article's own live summaryBn (which already carries them for most
// books) or the live library resource row (description) — verified
// 2026-12-05 against Supabase. If a count could not be sourced it is
// omitted from that descriptor (e.g. the 102 question bank has no sourced
// page count; the 104 Bengali book has no sourced page count). Page counts
// for the English books come from their verified build notes
// (103-En 139 pp, 104-En 123 pp, 105-En 227 pp, 106-En 180 pp,
// 102-En 174 pp; 105-Bn 207 pp is the retrofitted file).
// When a new book is uploaded, add its slug here with its verified
// counts — until then getBookDescriptor falls back to the article's own
// summary (truncated), or nothing when there is no summary either.

export type BookType = 'question-bank' | 'model-answers' | 'guide';
export type BookLanguage = 'bn' | 'en';

export interface BookBadges {
  language: BookLanguage;
  type: BookType;
}

// The 105 revision-notes book is written in English but its slug carries
// no 'english' — the library row titles it "Revision Notes (English)"
// and its own summary says the notes are in easy English. Special-cased
// here so it never gets a wrong বাংলা badge.
const ENGLISH_BY_CONTENT = new Set(['dib-part-1-105-repeated-questions-notes']);

/** Language + type badges for a hub book, derived from its slug. */
export function getBookBadges(slug: string): BookBadges {
  const language: BookLanguage =
    slug.includes('english') || ENGLISH_BY_CONTENT.has(slug) ? 'en' : 'bn';
  let type: BookType = 'model-answers';
  if (slug.includes('question-bank')) type = 'question-bank';
  else if (slug.includes('guide')) type = 'guide';
  return { language, type };
}

export function bookLanguageLabel(language: BookLanguage, lang: 'bn' | 'en'): string {
  if (language === 'en') return 'English';
  return lang === 'bn' ? 'বাংলা' : 'Bengali';
}

export function bookTypeLabel(type: BookType, lang: 'bn' | 'en'): string {
  if (lang === 'en') {
    return type === 'question-bank'
      ? 'Question Bank'
      : type === 'guide'
        ? 'Guide'
        : 'Model Answers';
  }
  return type === 'question-bank' ? 'প্রশ্নব্যাংক' : type === 'guide' ? 'গাইড' : 'মডেল উত্তর';
}

interface Descriptor {
  bn: string;
  en: string;
}

// One-line contents per hub book slug. Every number below is sourced from
// the live article summary or the live library resource row (see the file
// header); nothing here is guessed.
const BOOK_DESCRIPTORS: Record<string, Descriptor> = {
  // --- Question banks: 17 sessions, 136 questions each ---
  'dib-part-1-101-question-bank': {
    bn: '১৭ সেশনের পূর্ণ প্রশ্নপত্র · ১৩৬টি প্রশ্ন · ৩২৬টি অংশ · ১৩৬টি শর্ট নোট · ৪০ পৃষ্ঠা',
    en: '17 sessions · 136 questions · 326 parts · 136 short notes · 40 pages',
  },
  'dib-part-1-102-question-bank': {
    bn: '১৭ সেশনের পূর্ণ প্রশ্নপত্র · ১৩৬টি প্রশ্ন',
    en: '17 sessions · 136 questions',
  },
  'dib-part-1-103-question-bank': {
    bn: '১৭ সেশন · ১৩৬টি প্রশ্ন · ৩১৫টি অংশ · ১৩৬টি শর্ট নোট · ৫৭ পৃষ্ঠা',
    en: '17 sessions · 136 questions · 315 parts · 136 short notes · 57 pages',
  },
  'dib-part-1-104-question-bank': {
    bn: '১৭ সেশন · ১৩৬টি প্রশ্ন · ৩৭৭টি অংশ · ১৩৬টি শর্ট নোট · ৩৮ পৃষ্ঠা',
    en: '17 sessions · 136 questions · 377 parts · 136 short notes · 38 pages',
  },
  'dib-part-1-105-question-bank': {
    bn: '১৭ সেশন · ১৩৬টি প্রশ্ন · ৩৪৭টি অংশ · ১৩৪টি শর্ট নোট · ৩৭ পৃষ্ঠা',
    en: '17 sessions · 136 questions · 347 parts · 134 short notes · 37 pages',
  },
  'dib-part-1-106-question-bank': {
    bn: '১৭ সেশন · ১৩৬টি প্রশ্ন · ৪০৯টি অংশ · ১৩৫টি শর্ট নোট · ৩৭ পৃষ্ঠা',
    en: '17 sessions · 136 questions · 409 parts · 135 short notes · 37 pages',
  },
  // --- Repeated-question model answers ---
  'dib-part-1-101-topic-wise-guide': {
    bn: '২০১৮–২০২৬ সালের ১৪টি সেশনের মডেল উত্তর · ২৬ টপিক · ১১ অধ্যায় · ৩১৬ পৃষ্ঠা',
    en: 'Model answers for 14 sessions (2018–2026) · 26 topics · 11 chapters · 316 pages',
  },
  'dib-part-1-101-alternative-financial-system-model-answers-english': {
    bn: '২৬টি মূল প্রশ্নের মডেল উত্তর · ১৭টি শর্ট নোট · ২৫৮ পৃষ্ঠা',
    en: '26 main questions · 17 short notes · 258 pages',
  },
  'dib-part-1-101-repeated-model-answers': {
    bn: '২৬টি মূল প্রশ্নের মডেল উত্তর · ১৭টি শর্ট নোট · ২০৬ পৃষ্ঠা',
    en: '26 main questions · 17 short notes · 206 pages',
  },
  'dib-part-1-102-repeated-model-answers': {
    bn: '৩৯টি মূল প্রশ্নের উত্তর · ১৫টি শর্ট নোট · ১৪৩ পৃষ্ঠা',
    en: '39 main questions · 15 short notes · 143 pages',
  },
  'dib-part-1-102-repeated-model-answers-english': {
    bn: '৩৯টি প্রশ্নের মডেল উত্তর · ১৫টি শর্ট নোট · ১৭৪ পৃষ্ঠা',
    en: '39 questions · 15 short notes · 174 pages',
  },
  'dib-part-1-103-repeated-model-answers': {
    bn: '৩৫টি প্রধান প্রশ্ন · ১৭টি শর্ট নোট · ১১৬ পৃষ্ঠা',
    en: '35 main questions · 17 short notes · 116 pages',
  },
  'dib-part-1-103-repeated-model-answers-english': {
    bn: '৩৫টি প্রশ্নের মডেল উত্তর · ১৭টি শর্ট নোট · ১৩৯ পৃষ্ঠা',
    en: '35 questions · 17 short notes · 139 pages',
  },
  'dib-part-1-104-repeated-model-answers': {
    bn: '২৭টি মূল প্রশ্ন · ১২টি শর্ট নোট',
    en: '27 main questions · 12 short notes',
  },
  'dib-part-1-104-repeated-model-answers-english': {
    bn: '২৭টি প্রশ্নের মডেল উত্তর · ১২টি শর্ট নোট · ১২৩ পৃষ্ঠা',
    en: '27 questions · 12 short notes · 123 pages',
  },
  'dib-part-1-105-repeated-model-answers': {
    bn: '৫৬টি প্রশ্নের মডেল উত্তর · ৪২টি শর্ট নোট · ১৫টি কুরআন-হাদীসের উদ্ধৃতি · ২০৭ পৃষ্ঠা',
    en: '56 questions · 42 short notes · 15 Quran-Hadith quotes · 207 pages',
  },
  'dib-part-1-code-105-business-communication-model-answers-english': {
    bn: '৫৬টি প্রশ্নের উত্তর · ৪২টি শর্ট নোট · ২২৭ পৃষ্ঠা',
    en: '56 questions · 42 short notes · 227 pages',
  },
  'dib-part-1-105-repeated-questions-notes': {
    bn: '১৩টি বড় বিষয় · ২টি শর্ট নোট — সংক্ষিপ্ত নোট (ইংরেজি)',
    en: '13 key topics · 2 short notes — short revision notes in English',
  },
  'dib-part-1-106-repeated-model-answers': {
    bn: '৫১টি বড় প্রশ্নের মডেল উত্তর · ৩১টি শর্ট নোট',
    en: '51 main questions · 31 short notes',
  },
  'dib-part-1-106-repeated-model-answers-english': {
    bn: '৫১টি প্রশ্নের মডেল উত্তর · ৩১টি শর্ট নোট · ১৮০ পৃষ্ঠা',
    en: '51 questions · 31 short notes · 180 pages',
  },
  'dib-part-1-106-model-answers-2023-2025': {
    bn: '২০২৩–২০২৫ সালের ৬টি প্রশ্নপত্র · ৪২টি মূল প্রশ্ন · ৪৮টি শর্ট নোট · ২৯১ পৃষ্ঠা',
    en: '6 papers (2023–2025) · 42 main questions · 48 short notes · 291 pages',
  },
  'dib-part-1-code-106-model-answers': {
    bn: '১৫টি অধ্যায় · ৮ নম্বরের পয়েন্টভিত্তিক মডেল উত্তর · ৬৩ পৃষ্ঠা',
    en: '15 chapters · point-based model answers for 8-mark questions · 63 pages',
  },
  // --- Complete guides ---
  'dib-part-1-101-alternative-financial-system-guide': {
    bn: 'পরীক্ষার ধরন · সবচেয়ে বেশি আসা প্রশ্ন · শর্ট নোট · সুকুকের সংখ্যা',
    en: 'Exam pattern · most repeated questions · short notes · Sukuk figures',
  },
  'dib-part-1-102-principles-of-economics-guide': {
    bn: 'পরীক্ষার ধরন · ১৭ সেশনের সবচেয়ে বেশি আসা প্রশ্ন · শর্ট নোট',
    en: 'Exam pattern · most repeated questions from 17 sessions · short notes',
  },
  'dib-part-1-102-principles-of-economics-guide-english': {
    bn: 'পরীক্ষার ধরন · ৩৯টি সবচেয়ে বেশি আসা প্রশ্ন · ১৫টি শর্ট নোট',
    en: 'Exam pattern · 39 most repeated questions · 15 short notes',
  },
  'dib-part-1-102-topic-wise-guide': {
    bn: '১২ অধ্যায় · ৪০ টপিক · ৬৯ শর্ট নোট · ৪৬৩টি উত্তর · ৩১৬ পৃষ্ঠা',
    en: '12 chapters · 40 topics · 69 short notes · 463 answers · 316 pages',
  },
  'dib-part-1-103-topic-wise-guide': {
    bn: '১০ অধ্যায় · ৪০ টপিক · ২৯ শর্ট নোট · ৪০১টি উত্তর · ৫৮০ পৃষ্ঠা',
    en: '10 chapters · 40 topics · 29 short notes · 401 answers · 580 pages',
  },
  'dib-part-1-104-topic-wise-guide': {
    bn: '১২ অধ্যায় · ৩৬ টপিক · ২৩ শর্ট নোট · ৫১৩টি উত্তর · ৫০০ পৃষ্ঠা',
    en: '12 chapters · 36 topics · 23 short notes · 513 answers · 500 pages',
  },
  'dib-part-1-106-topic-wise-guide': {
    bn: '১৪ অধ্যায় · ৫৩ টপিক · ১০ শর্ট নোট · ৫৪৪টি উত্তর · ৬৪৯ পৃষ্ঠা',
    en: '14 chapters · 53 topics · 10 short notes · 544 answers · 649 pages',
  },
  'dib-part-1-106-theory-and-practice-of-banking-guide': {
    bn: 'পরীক্ষার ধরন · ১৭ সেশনের সবচেয়ে বেশি আসা প্রশ্ন · শর্ট নোট · নভেম্বর ২০২৬ বিশ্লেষণ',
    en: 'Exam pattern · most repeated questions from 17 sessions · short notes · Nov 2026 analysis',
  },
  'banking-diploma-guide-dib-part-1-part-2': {
    bn: 'DIB পার্ট ১ ও পার্ট ২ — বিষয়, পরীক্ষার ধরন ও প্রস্তুতি',
    en: 'DIB Part 1 & Part 2 — subjects, exam pattern & preparation',
  },
};

function truncateSummary(text: string, maxChars = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 60 ? lastSpace : maxChars).trim()}…`;
}

/**
 * One-line contents descriptor for a hub book card. Prefers the verified
 * per-slug entry above; falls back to the article's own summary (which is
 * what the article itself already tells the reader), truncated; returns
 * undefined when neither exists, so the card simply shows no descriptor
 * rather than an invented one.
 */
export function getBookDescriptor(
  article: { slug: string; summaryBn?: string; summary?: string },
  lang: 'bn' | 'en',
): string | undefined {
  const entry = BOOK_DESCRIPTORS[article.slug];
  if (entry) return lang === 'bn' ? entry.bn : entry.en;
  const summary = lang === 'bn' ? article.summaryBn || article.summary : article.summary || article.summaryBn;
  const text = (summary || '').trim();
  return text ? truncateSummary(text) : undefined;
}
