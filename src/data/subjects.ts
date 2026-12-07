/**
 * DIB subject catalogue (IBTRA official subject names) and the helpers that
 * map live articles to subjects.
 *
 * Subject mapping is by article SLUG and TAGS, never by menuCategory:
 * menuCategory is null for most articles, and `bfiu-circuler-26` carries
 * dib-part-2 without being a 201-206 subject. Slugs carry the code as
 * `dib-part-1-101-...`, `dib-part-1-code-105-...` or
 * `november-2026-exam-common-analysis-103-104` (two codes); tags carry it
 * as `Code 105` / `DIB 106`.
 */

import { Article } from '../types';

export interface SubjectDef {
  code: string;
  part: 1 | 2;
  nameBn: string;
  nameEn: string;
}

export const SUBJECTS: SubjectDef[] = [
  { code: '101', part: 1, nameBn: 'বিকল্প আর্থিক ব্যবস্থা', nameEn: 'Alternative Financial System' },
  { code: '102', part: 1, nameBn: 'অর্থনীতির মূলনীতি: প্রচলিত ও ইসলামী', nameEn: 'Principles of Economics: Conventional and Islamic' },
  { code: '103', part: 1, nameBn: 'হিসাববিজ্ঞানের মূলনীতি', nameEn: 'Principles of Accounting' },
  { code: '104', part: 1, nameBn: 'ব্যবস্থাপনার মূলনীতি', nameEn: 'Principles of Management' },
  { code: '105', part: 1, nameBn: 'ব্যবসায়িক যোগাযোগ', nameEn: 'Business Communication' },
  { code: '106', part: 1, nameBn: 'ব্যাংকিং তত্ত্ব ও অনুশীলন: ইসলামী ও প্রচলিত', nameEn: 'Theory and Practice of Banking: Islamic and Conventional' },
  { code: '201', part: 2, nameBn: 'বিনিয়োগ ব্যবস্থাপনা', nameEn: 'Investment Management' },
  { code: '202', part: 2, nameBn: 'আন্তর্জাতিক বাণিজ্য ও অর্থায়ন', nameEn: 'International Trade and Finance' },
  { code: '203', part: 2, nameBn: 'ব্যাংকিংয়ে নৈতিকতা ও আইনি পরিবেশ', nameEn: 'Ethics in Banking & Legal Environment' },
  { code: '204', part: 2, nameBn: 'ব্যবস্থাপনা হিসাববিজ্ঞান ও আর্থিক ব্যবস্থাপনা', nameEn: 'Management Accounting & Financial Management' },
  { code: '205', part: 2, nameBn: 'ই-ব্যাংকিং', nameEn: 'E-Banking' },
  { code: '206', part: 2, nameBn: 'ক্ষুদ্রঋণ ও পল্লী ব্যাংকিং: প্রচলিত ও ইসলামী', nameEn: 'Micro Finance & Rural Banking: Conventional & Islamic' },
];

export const getSubjectByCode = (code: string): SubjectDef | undefined =>
  SUBJECTS.find((s) => s.code === code);

export const isSubjectCode = (code: string): boolean =>
  SUBJECTS.some((s) => s.code === code);

// Matches a standalone code in a slug: `-101-`, `code-105-`, `-103-104`.
// The trailing separator is a lookahead (not consumed) so that a second
// code after it — e.g. the `104` in `...-analysis-103-104` — still matches.
// The lookahead also keeps `2023`/`2025` (year ranges in slugs such as
// `...-model-answers-2023-2025`) from matching as code 202.
const SLUG_CODE_RE = /(?:^|[-_])(?:code[-_])?(10[1-6]|20[1-6])(?=[-_]|$)/g;
const TAG_CODE_RE = /(?:code|dib)\s*(10[1-6]|20[1-6])\b/i;

export function articleSubjectCodes(article: Article): string[] {
  const codes = new Set<string>();
  const slug = article.slug || '';
  SLUG_CODE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SLUG_CODE_RE.exec(slug)) !== null) {
    codes.add(m[1]);
  }
  for (const tag of article.tags || []) {
    const tm = TAG_CODE_RE.exec(tag);
    if (tm) codes.add(tm[1]);
  }
  return [...codes].filter(isSubjectCode);
}

/** Published articles belonging to a subject, newest first. */
export function getSubjectArticles(articles: Article[], code: string): Article[] {
  return articles
    .filter((a) => a.status !== 'draft' && !a.isDraft && articleSubjectCodes(a).includes(code))
    .sort((a, b) => {
      const dateA = a.publishedAt || a.publishedDate || '';
      const dateB = b.publishedAt || b.publishedDate || '';
      return dateB.localeCompare(dateA);
    });
}

export const hasArticlePdf = (a: Article): boolean =>
  Boolean(a.pdfUrl || (a as unknown as { pdf_url?: string }).pdf_url);

/** Code 105's guide material is the English model-answers book (decided 7 Dec 2026 — the Bengali topic-wise guide was removed): its slug carries 'model-answers', not 'guide', so it is treated as a guide here. */
export const ENGLISH_GUIDE_105_SLUG = 'dib-part-1-code-105-business-communication-model-answers-english';

export const isGuideArticle = (a: Article): boolean =>
  a.slug.includes('guide') || a.slug === ENGLISH_GUIDE_105_SLUG;
export const isRepeatedArticle = (a: Article): boolean => a.slug.includes('repeated');

export const isQuestionBankArticle = (a: Article): boolean => a.slug.includes('question-bank');
export const isModelAnswerArticle = (a: Article): boolean =>
  a.slug.includes('repeated') || a.slug.includes('model-answers');

/** The subject's past-years question-bank articles (each carries its PDF). Shown once, in box 1 only — never also in the model-answers box. */
export function subjectQuestionBankArticles(articles: Article[], code: string): Article[] {
  return getSubjectArticles(articles, code).filter((a) => isQuestionBankArticle(a) && hasArticlePdf(a));
}

/** The subject's repeated-question model-answer articles, Bengali and English versions together (their slugs contain 'repeated' or 'model-answers'). Shown once, in box 2 only. The English 105 book is excepted: it lives in the Guide box (see ENGLISH_GUIDE_105_SLUG), so it must not also appear here. */
export function subjectModelAnswerArticles(articles: Article[], code: string): Article[] {
  return getSubjectArticles(articles, code).filter(
    (a) => isModelAnswerArticle(a) && a.slug !== ENGLISH_GUIDE_105_SLUG,
  );
}

/** The subject's topic-wise guide articles (their slugs contain 'guide'), NOT the site-wide Diploma Guide — that lives in the Syllabus box only. Shown once, in the Guide box only. Topic-wise guides are Bengali-only (decided 5 Dec 2026) — except Code 105, whose guide is the English model-answers book (ENGLISH_GUIDE_105_SLUG, decided 7 Dec 2026). */
export function subjectGuideArticles(articles: Article[], code: string): Article[] {
  return getSubjectArticles(articles, code).filter(
    (a) => isGuideArticle(a) && a.slug !== DIPLOMA_GUIDE_SLUG,
  );
}

// Chips for a subject card, derived only from the subject's live articles —
// the same items as the subject hub, each shown once and only when it
// exists: "বিগত সালের প্রশ্ন" (question bank), "রিপিট প্রশ্নের উত্তর"
// (model answers, Bengali + English together), "গাইড" (Bengali topic-wise
// guide), "ইংরেজি গাইড" (English guide — fires only for 105, whose guide
// is the English book; other topic-wise guides are Bengali-only). Empty when the subject has no articles —
// the card then shows "শীঘ্রই আসছে" instead.
export function getSubjectChips(articles: Article[], code: string): string[] {
  const subs = getSubjectArticles(articles, code);
  const chips: string[] = [];
  if (subs.some(isQuestionBankArticle)) chips.push('বিগত সালের প্রশ্ন');
  if (subs.some(isModelAnswerArticle)) chips.push('রিপিট প্রশ্নের উত্তর');
  const guides = subs.filter(isGuideArticle);
  if (guides.some((a) => !a.slug.includes('english'))) chips.push('গাইড');
  if (guides.some((a) => a.slug.includes('english'))) chips.push('ইংরেজি গাইড');
  if (chips.length === 0 && subs.some(hasArticlePdf)) chips.push('নোট PDF');
  return chips;
}

// Hero search topic index: a topic name the reader types maps to the subject
// hub that covers it. These are search keywords (same pattern as the hero's
// existing hardcoded topic list), not article data.
export const TOPIC_TO_SUBJECT: { topicBn: string; topicEn: string; code: string }[] = [
  { topicBn: 'মুদারাবা', topicEn: 'Mudaraba', code: '106' },
  { topicBn: 'মুশারাকা', topicEn: 'Musharaka', code: '106' },
  { topicBn: 'বাই-মুরাবাহা', topicEn: 'Bai-Murabaha', code: '106' },
  { topicBn: 'আল-ওয়াদিয়াহ', topicEn: 'Al-Wadiah', code: '106' },
  { topicBn: 'রিবা ও মুনাফার পার্থক্য', topicEn: 'Riba vs Profit', code: '106' },
  { topicBn: 'সুকুক', topicEn: 'Sukuk', code: '101' },
  { topicBn: 'তাকাফুল', topicEn: 'Takaful', code: '101' },
  { topicBn: 'ইসলামী অর্থ বাজার', topicEn: 'Islamic Money Market', code: '101' },
  { topicBn: 'ঝুঁকি ব্যবস্থাপনা', topicEn: 'Risk Management', code: '101' },
  { topicBn: 'বিকল্প আর্থিক ব্যবস্থা', topicEn: 'Alternative Financial System', code: '101' },
];

// The site-wide Diploma Guide article (covers every subject's syllabus and
// exam pattern). Looked up by its stable slug; null when it is not published.
export const DIPLOMA_GUIDE_SLUG = 'banking-diploma-guide-dib-part-1-part-2';
