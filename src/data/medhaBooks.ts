/**
 * মেধা সিরিজ — বিষয়ভিত্তিক প্রশ্ন-উত্তর-ব্যাখ্যার ফ্রি বই (১২ ডিসেম্বর ২০২৬)।
 * Source of truth: src/data/medhaBooks.json। নতুন বই = JSON-এ একটা
 * এন্ট্রি যোগ করা (PDF + কাভার Google Drive-এ anyone-with-link শেয়ার
 * করে driveId/coverDriveId বসানো)। সার্ভার কপি server-data/medhaData.js
 * — scripts/sync-medha-data.mjs (prebuild) দিয়ে তৈরি হয়, প্রিরেন্ডার
 * (api/og.js) ও সাইটম্যাপের জন্য।
 */
import medhaBooksJson from './medhaBooks.json';

export interface MedhaBook {
  slug: string;
  subjectBn: string;
  titleBn: string;
  pages: number;
  questions: number;
  sizeMb: number;
  fileName: string;
  /** Google Drive file id of the PDF (anyone-with-link reader). */
  driveId: string;
  /** Google Drive file id of the cover JPG (anyone-with-link reader). */
  coverDriveId: string;
  descriptionBn: string;
}

export const MEDHA_BOOKS: MedhaBook[] = medhaBooksJson as MedhaBook[];

export function getMedhaBookBySlug(slug: string | null | undefined): MedhaBook | undefined {
  if (!slug) return undefined;
  return MEDHA_BOOKS.find((b) => b.slug === slug);
}

export function isMedhaSlug(slug: string | null | undefined): slug is string {
  return typeof slug === 'string' && MEDHA_BOOKS.some((b) => b.slug === slug);
}

/** Direct download (no Drive preview page, no login). */
export function medhaDownloadUrl(book: MedhaBook): string {
  return `https://drive.google.com/uc?export=download&id=${book.driveId}`;
}

export function medhaCoverUrl(book: MedhaBook): string {
  // Site-hosted cover (SVG with embedded JPG — push-files is text-only,
  // and Drive thumbnail URLs failed to load in Google's Inspection Tool).
  return `/images/medha/medha-${book.slug}-cover.svg`;
}
