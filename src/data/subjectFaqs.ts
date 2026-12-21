/**
 * Per-subject FAQs for the subject hub pages (/subject/101 ... /subject/206).
 * 5-7 questions + answers per subject, Bengali (weekly GEO FAQ adds one
 * to a priority subject in rotation).
 *
 * Sources (verified facts only — never invented pass marks, dates or
 * figures):
 * - 101 and 106: the 5 FAQs already written in the published guide drafts
 *   (~/workspace/dib-101-guide/draft-101-guide.md and
 *   ~/workspace/dib-106-guide/draft-106-guide.md), reused verbatim.
 * - 102 (21 Dec 2026 GEO), 103 and 104: top-topic counts from their
 *   repeated-question banks / published guide
 *   (~/workspace/your_files/dib-part-1-103-repeated-questions.md and
 *   ...-104-..., Sep 2016 – May 2026).
 * - Every subject: the DIB exam pattern (3 hours, full marks 100, pass
 *   mark 45, 8 main questions answer any 5, short notes any 5 of 8 at
 *   4 marks each; questions in English, answers in English) and the fact
 *   that DIB is conducted by IBTRA — from the published Banking Diploma
 *   Guide and the Nov 2026 Code 106 paper header.
 * - 102 / 105 / 201-206: the subject scope is stated from the official
 *   IBTRA subject name only; where a subject has no book yet the answer
 *   says so honestly ("শীঘ্রই আসছে") instead of promising one.
 */

export interface SubjectFaq {
  question: string;
  answer: string;
}

const PATTERN_ANSWER =
  '৩ ঘণ্টা। ৮টি বড় প্রশ্নের মধ্যে যেকোনো ৫টির উত্তর দিতে হয়। সঙ্গে থাকে শর্ট নোট অংশ: ৮টির মধ্যে যেকোনো ৫টি, প্রতিটি ৪ নম্বর। প্রশ্ন ইংরেজিতে হয়, উত্তরও ইংরেজিতে লিখতে হয়।';

const CONDUCTED_BY = 'DIB পরীক্ষা পরিচালনা করে IBTRA।';

function comingSoon(): string {
  return `এই সাবজেক্টের বই এখনো তৈরি হয়নি — শীঘ্রই আসছে। আপাতত ব্যাংকিং ডিপ্লোমা গাইডটি দেখুন, যেখানে সব সাবজেক্টের পরীক্ষার ধরন ও প্রস্তুতির রূপরেখা আছে।`;
}

export const SUBJECT_FAQS: Record<string, SubjectFaq[]> = {
  '101': [
    { question: '১০১ সাবজেক্টটি কী নিয়ে?', answer: 'বিকল্প আর্থিক ব্যবস্থা (Alternative Financial System) — প্রচলিত সুদভিত্তিক ব্যবস্থার বিকল্প শরিয়াহভিত্তিক আর্থিক ব্যবস্থা; সুকুক, তাকাফুল, ইসলামী অর্থ বাজার ও ঝুঁকি ব্যবস্থাপনা এর প্রধান বিষয়।' },
    { question: '১০১-এ পাস নম্বর কত?', answer: '৪৫। সব সেশনে একই নিয়ম: পূর্ণমান ১০০, পাস নম্বর ৪৫।' },
    { question: '১০১ কি সবসময় Alternative Financial System ছিল?', answer: 'না। ২০১৬ ও ২০১৭ সালে ১০১ ছিল Islamic Ideology। এপ্রিল ২০১৮ থেকে বিষয়টি Alternative Financial System হয়েছে।' },
    { question: 'সবচেয়ে বেশি আসা প্রশ্ন কোনটি?', answer: 'Alternative Financial System-এর ধারণা ও Sukuk — দুটিই ১৩ বার করে এসেছে।' },
    { question: 'কোন বই পড়বো?', answer: 'এই সাইটের ৩১৬ পাতার মডেল উত্তর বই: বিষয়ভিত্তিক উত্তর ও সাল অনুযায়ী প্রশ্নপত্রের পরিশিষ্টসহ।' },
    { question: 'নভেম্বর ২০২৬-এর প্রশ্নপত্র কি এই গাইডে আছে?', answer: 'না, নভেম্বর ২০২৬ সাইকেলের ১০১-এর প্রশ্নপত্র এখনো পাওয়া যায়নি। পেলে এই গাইডে যোগ করা হবে।' },
    { question: '১০১-এর প্রস্তুতির বই কোথায় পাব?', answer: 'এই হাবেই ১০১-এর টপিক-ভিত্তিক পূর্ণাঙ্গ গাইড (৩১৬ পাতা), রিপিটেড প্রশ্নের মডেল উত্তর বই (বাংলা, ২০৬ পাতা) ও ইংরেজি মডেল উত্তর বই (২৫৮ পাতা) আছে — PDF সহ।' },
  ],
  '102': [
    { question: '১০২ সাবজেক্টটি কী নিয়ে?', answer: 'অর্থনীতির মূলনীতি: প্রচলিত ও ইসলামী — প্রচলিত অর্থনীতির মূল ধারণার পাশাপাশি ইসলামী অর্থনীতির নীতিমালা।' },
    { question: '১০২-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'সবচেয়ে বেশি আসা প্রশ্ন কোনটি?', answer: 'ইসলামী অর্থনীতির সংজ্ঞা, বৈশিষ্ট্য ও প্রচলিত অর্থনীতির সঙ্গে তুলনা — সেপ্টেম্বর ২০১৬ থেকে মে ২০২৬ পর্যন্ত ১৭ সেশনের সবকটিতেই এসেছে।' },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '১০২-এর প্রস্তুতির বই কোথায় পাব?', answer: 'এই হাবেই ১০২-এর টপিক-ভিত্তিক পূর্ণাঙ্গ গাইড (৩১৬ পাতা) ও রিপিটেড প্রশ্নের মডেল উত্তর বই আছে — PDF সহ।' },
  ],
  '103': [
    { question: '১০৩-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'সবচেয়ে বেশি আসা প্রশ্ন কোনটি?', answer: 'Trial Balance থেকে Income Statement ও Balance Sheet তৈরি (কোম্পানি) এবং ব্যাংকের Trial Balance থেকে Profit and Loss Account ও Balance Sheet — দুটিই ১৭ বার করে এসেছে (সেপ্টেম্বর ২০১৬–মে ২০২৬)।' },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '১০৩-এর প্রস্তুতির বই কোথায় পাব?', answer: 'এই হাবেই ১০৩-এর টপিক-ভিত্তিক পূর্ণাঙ্গ গাইড (৫৮০ পাতা) ও রিপিটেড প্রশ্নের মডেল উত্তর বই আছে — PDF সহ।' },
  ],
  '104': [
    { question: '১০৪-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'সবচেয়ে বেশি আসা প্রশ্ন কোনটি?', answer: 'নেতৃত্ব (Leadership) — ১৩ বার। তারপর ইসলামি ব্যবস্থাপনা বনাম প্রচলিত ব্যবস্থাপনা ও প্রেষণা (Motivation) — ১২ বার করে (সেপ্টেম্বর ২০১৬–মে ২০২৬)।' },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '১০৪-এর প্রস্তুতির বই কোথায় পাব?', answer: 'এই হাবেই ১০৪-এর টপিক-ভিত্তিক পূর্ণাঙ্গ গাইড (৫০০ পাতা) ও রিপিটেড প্রশ্নের মডেল উত্তর বই আছে — PDF সহ।' },
  ],
  '105': [
    { question: '১০৫ সাবজেক্টটি কী নিয়ে?', answer: 'ব্যবসায়িক যোগাযোগ (Business Communication) — ব্যাংকিং ও ব্যবসায়িক পরিবেশে যোগাযোগের নীতিমালা ও প্রয়োগ।' },
    { question: '১০৫-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '১০৫-এর প্রস্তুতির বই কোথায় পাব?', answer: 'এই হাবেই ১০৫-এর গাইড হিসেবে বিজনেস কমিউনিকেশনের ইংরেজি মডেল-উত্তর বই আছে (২২৭ পাতা — ৫৬টি প্রশ্নের উত্তর + ৪২টি শর্ট নোট) — PDF সহ। বাংলা রিপিটেড প্রশ্নের মডেল উত্তর বইও আছে।' },
  ],
  '106': [
    { question: '১০৬-এ পাস নম্বর কত?', answer: '৪৫। নভেম্বর ২০২৬ প্রশ্নপত্রের শিরোনামে পূর্ণমান ১০০ ও পাস নম্বর ৪৫ লেখা আছে।' },
    { question: 'প্রশ্ন কোন ভাষায় হয়?', answer: 'ইংরেজিতে। উত্তরও ইংরেজিতে লিখতে হয়।' },
    { question: 'সবচেয়ে বেশি আসা প্রশ্ন কোনটি?', answer: 'Deposit Mix ও Asset Liability Management — দুটিই ৯ বার করে এসেছে।' },
    { question: 'কোন বই পড়বো?', answer: 'এই সাইটের চারটি ফ্রি বই: টপিক-ভিত্তিক পূর্ণাঙ্গ গাইড (৬৪৯ পাতা), ২০২৩–২০২৫ মডেল উত্তর (২৯১ পাতা), রিপিটেড প্রশ্নের মডেল উত্তর (১৩৭ পাতা) ও ৬৩ পাতার মডেল উত্তর বই।' },
    { question: 'নভেম্বর ২০২৬-এ সাজেশন কতটা কমন এসেছে?', answer: '২১টি অংশের মধ্যে ১৬টি (৭৬%) আগের কোনো না কোনো সেশনে এসেছিল। ৭টি বড় প্রশ্নের মধ্যে ৩টি পুরোপুরি কমন ছিল।' },
    { question: '১০৬-এর প্রস্তুতির বই কোথায় পাব?', answer: 'এই হাবেই ১০৬-এর টপিক-ভিত্তিক পূর্ণাঙ্গ গাইড (৬৪৯ পাতা) ও রিপিটেড প্রশ্নের মডেল উত্তর বই আছে — PDF সহ।' },
  ],
  '201': [
    { question: '২০১ সাবজেক্টটি কী নিয়ে?', answer: 'বিনিয়োগ ব্যবস্থাপনা (Investment Management) — বিনিয়োগের নীতিমালা ও ব্যবস্থাপনা।' },
    { question: '২০১-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '২০১-এর প্রস্তুতির বই কোথায় পাব?', answer: comingSoon() },
  ],
  '202': [
    { question: '২০২ সাবজেক্টটি কী নিয়ে?', answer: 'আন্তর্জাতিক বাণিজ্য ও অর্থায়ন (International Trade and Finance) — আমদানি-রপ্তানি ও আন্তর্জাতিক লেনদেনের অর্থায়ন।' },
    { question: '২০২-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '২০২-এর প্রস্তুতির বই কোথায় পাব?', answer: comingSoon() },
  ],
  '203': [
    { question: '২০৩ সাবজেক্টটি কী নিয়ে?', answer: 'ব্যাংকিংয়ে নৈতিকতা ও আইনি পরিবেশ (Ethics in Banking & Legal Environment) — ব্যাংকিংয়ের নৈতিক মানদণ্ড ও সংশ্লিষ্ট আইন।' },
    { question: '২০৩-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '২০৩-এর প্রস্তুতির বই কোথায় পাব?', answer: comingSoon() },
  ],
  '204': [
    { question: '২০৪ সাবজেক্টটি কী নিয়ে?', answer: 'ব্যবস্থাপনা হিসাববিজ্ঞান ও আর্থিক ব্যবস্থাপনা (Management Accounting & Financial Management) — হিসাবের তথ্য দিয়ে সিদ্ধান্ত গ্রহণ ও অর্থ ব্যবস্থাপনা।' },
    { question: '২০৪-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '২০৪-এর প্রস্তুতির বই কোথায় পাব?', answer: comingSoon() },
  ],
  '205': [
    { question: '২০৫ সাবজেক্টটি কী নিয়ে?', answer: 'ই-ব্যাংকিং (E-Banking) — ইলেকট্রনিক মাধ্যমে ব্যাংকিং সেবা।' },
    { question: '২০৫-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '২০৫-এর প্রস্তুতির বই কোথায় পাব?', answer: comingSoon() },
  ],
  '206': [
    { question: '২০৬ সাবজেক্টটি কী নিয়ে?', answer: 'ক্ষুদ্রঋণ ও পল্লী ব্যাংকিং: প্রচলিত ও ইসলামী (Micro Finance & Rural Banking: Conventional & Islamic) — ক্ষুদ্রঋণ ও গ্রামীণ ব্যাংকিংয়ের প্রচলিত ও ইসলামী ধারা।' },
    { question: '২০৬-এ পাস নম্বর কত?', answer: '৪৫। পূর্ণমান ১০০।' },
    { question: 'পরীক্ষার ধরন কেমন?', answer: PATTERN_ANSWER },
    { question: 'DIB পরীক্ষা কে পরিচালনা করে?', answer: CONDUCTED_BY },
    { question: '২০৬-এর প্রস্তুতির বই কোথায় পাব?', answer: comingSoon() },
  ],
};

export function getSubjectFaqs(code: string): SubjectFaq[] {
  return SUBJECT_FAQS[code] || [];
}
