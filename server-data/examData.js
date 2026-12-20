// GENERATED FILE — do not edit by hand.
// Source of truth: src/data/exams.json (also imported by
// src/data/exams.ts). Regenerate with:
//   node scripts/sync-exam-data.mjs
// (runs automatically as `prebuild` before `npm run build`).
// META ONLY — questions and correct-answer keys are deliberately NOT
// copied here, so the prerender (api/og.js) can never leak answers.
export const examMeta = [
  {
    "slug": "ntrca-school-17th-18th-20-mcq",
    "titleBn": "NTRCA স্কুল পর্যায় — ১৭তম ও ১৮তম (২০টি MCQ)",
    "titleEn": "NTRCA School Level — 17th & 18th (20 MCQs)",
    "descriptionBn": "১৭তম (২০২৩) ও ১৮তম (২০২৪) শিক্ষক নিবন্ধন প্রিলিমিনারি পরীক্ষার যাচাই করা প্রশ্ন থেকে ২০টি MCQ — বাংলা, ইংরেজি, গণিত ও সাধারণ জ্ঞান।",
    "durationMinutes": 20,
    "negativeMarking": 0.25,
    "passPercent": 40,
    "sourceBn": "NTRCA প্রিলিমিনারি প্রশ্নব্যাংক (৬ষ্ঠ–১৮তম) — যাচাই করা প্রশ্ন",
    "questionCount": 20
  },
  {
    "slug": "army-rco-english-pdf1-20-mcq",
    "titleBn": "বাংলাদেশ সেনাবাহিনী — ধর্মীয় পরামর্শদানকারী কর্মকর্তা পদে নিয়োগ পরীক্ষা: English PDF-১ (২০টি MCQ)",
    "titleEn": "Bangladesh Army — Religious Counselling Officer Recruitment Exam: English PDF-1 (20 MCQs)",
    "descriptionBn": "বাংলাদেশ সেনাবাহিনীর ধর্মীয় পরামর্শদানকারী কর্মকর্তা পদের প্রস্তুতির জন্য PDF-১ (Tense, Right Form of Verbs ও Subject–Verb Agreement)-এর উপর ২০টি MCQ। মূল পরীক্ষা লিখিত হবে; এই MCQ শুধু অনুশীলন ও নিজের অবস্থান যাচাইয়ের জন্য।",
    "durationMinutes": 15,
    "negativeMarking": 0,
    "passPercent": 40,
    "sourceBn": "PDF-১-এর নিয়মের ভিত্তিতে তৈরি মডেল প্রশ্ন",
    "questionCount": 20
  },
  {
    "slug": "army-rco-bangla-pdf2-20-mcq",
    "titleBn": "বাংলাদেশ সেনাবাহিনী — ধর্মীয় পরামর্শদানকারী কর্মকর্তা পদে নিয়োগ পরীক্ষা: বাংলা PDF-২ (২০টি MCQ)",
    "titleEn": "Bangladesh Army — Religious Counselling Officer Recruitment Exam: Bangla PDF-2 (20 MCQs)",
    "descriptionBn": "বাংলাদেশ সেনাবাহিনীর ধর্মীয় পরামর্শদানকারী কর্মকর্তা পদের প্রস্তুতির জন্য বাংলা PDF-২ (সন্ধি, সমাস ও কারক ও বিভক্তি)-এর উপর ২০টি MCQ। মূল পরীক্ষা লিখিত হবে; এই MCQ শুধু অনুশীলন ও নিজের অবস্থান যাচাইয়ের জন্য।",
    "durationMinutes": 15,
    "negativeMarking": 0,
    "passPercent": 40,
    "sourceBn": "PDF-২-এর নিয়মের ভিত্তিতে তৈরি মডেল প্রশ্ন",
    "questionCount": 20
  }
];

export function getExamMetaBySlug(slug) {
  if (!slug) return undefined;
  return examMeta.find((e) => e.slug === slug);
}

export function isExamSlug(slug) {
  return typeof slug === 'string' && examMeta.some((e) => e.slug === slug);
}
