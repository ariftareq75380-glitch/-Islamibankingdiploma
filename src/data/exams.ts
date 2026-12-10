/**
 * MCQ এক্সাম পোর্টাল — ধাপ ১ (১০ ডিসেম্বর ২০২৬, মালিকের অনুমোদনে)।
 * Source of truth: src/data/exams.json — শুধু verified প্রশ্ন।
 * প্রথম পরীক্ষা: NTRCA স্কুল ১৭তম + ১৮তম থেকে ২০টি MCQ (প্রতি সাল থেকে
 * ১০টি — বাংলা ৩, ইংরেজি ৩, গণিত ২, সাধারণ জ্ঞান ২)।
 * উৎস ফাইল: ~/workspace/ntrca-preli-question-bank/drafts/{17th,18th}-school.json
 * ("?" বা বাতিল প্রশ্ন নেওয়া হয়নি; উত্তর/ব্যাখ্যা যাচাই করা বইয়েরটাই)।
 * সার্ভার কপি server-data/examData.js — scripts/sync-exam-data.mjs
 * (prebuild) দিয়ে তৈরি হয়, শুধু মেটা (প্রশ্ন/উত্তর নয়) — প্রিরেন্ডার
 * (api/og.js) যেন উত্তরের চাবি ছড়িয়ে না দেয়।
 */
import examsJson from './exams.json';

export interface ExamQuestion {
  id: string;
  /** '17th' | '18th' — কোন সালের প্রশ্নপত্র থেকে নেওয়া। */
  paper: string;
  /** ওই সালের প্রশ্নপত্রে প্রশ্ন নম্বর। */
  qNo: number;
  subject: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Exam {
  slug: string;
  titleBn: string;
  titleEn: string;
  descriptionBn: string;
  durationMinutes: number;
  /** ভুল উত্তরে কাটা নম্বর (যেমন ০.২৫)। */
  negativeMarking: number;
  /** পাস শতাংশ (যেমন ৪০)। */
  passPercent: number;
  sourceBn: string;
  questions: ExamQuestion[];
}

export const EXAMS: Exam[] = examsJson as Exam[];

export function getExamBySlug(slug: string | null | undefined): Exam | undefined {
  if (!slug) return undefined;
  return EXAMS.find((e) => e.slug === slug);
}

export function isExamSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && EXAMS.some((e) => e.slug === slug);
}

/** স্কোর = সঠিক − নেগেটিভ × ভুল; ০-এর নিচে নয়; দশমিক ২ ঘর পর্যন্ত। */
export function calculateExamScore(
  exam: Exam,
  answers: Record<string, number>,
): { correct: number; wrong: number; skipped: number; score: number; total: number; percent: number; passed: boolean } {
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  for (const q of exam.questions) {
    const a = answers[q.id];
    if (a === undefined) skipped += 1;
    else if (a === q.correctIndex) correct += 1;
    else wrong += 1;
  }
  const raw = correct - exam.negativeMarking * wrong;
  const score = Math.max(0, Math.round(raw * 100) / 100);
  const total = exam.questions.length;
  const percent = total > 0 ? Math.round((score / total) * 1000) / 10 : 0;
  return { correct, wrong, skipped, score, total, percent, passed: percent >= exam.passPercent };
}
