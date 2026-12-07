// Static preview images for real PDFs, rendered from the PDF files
// themselves (pdftoppm at 120 DPI -> webp -> base64 data URIs).
//
// WHY base64 in code, not files under public/images/: the deploy
// pipeline available to this agent only accepts text files, so binary
// image files cannot be committed through it. The images therefore live
// in code as data URIs.
//
// WHY one module per book (src/utils/pdfCovers/): the six books' images
// together are ~1.26 MB of base64. They used to live in this single
// module, so opening ANY article page downloaded and parsed all six
// books' images (a ~930 KB gzip JS chunk) just to show two of them.
// Now each book's images are their own lazily imported chunk, so an
// article page only fetches that one book's ~160-290 KB of images.
//
// To add a preview for a future real PDF: render its first pages to
// webp (pdftoppm -r 120), base64-encode them, add one file under
// src/utils/pdfCovers/ exporting the image array as default, and add
// one entry below keyed by a distinctive part of the PDF file name.
// Anything without an entry gets the styled placeholder card - never
// an iframe, never a fake file.

const PDF_COVER_LOADERS: {
  match: string;
  load: () => Promise<{ default: string[] }>;
}[] = [
  {
// Code 106 model-answers book (63 pages). The article copy and the
// library copy are the same PDF uploaded twice, so one entry covers
// both storage URLs.
    match: 'diploma-islamic-banking-part-i.pdf',
    load: () => import('./pdfCovers/106-model-answers'),
  },
  {
// Code 105 model-answers book, English version (227 pages).
// Attached to the article dib-part-1-code-105-business-communication-
// model-answers-english; the match is the distinctive file name.
    match: 'dib-part-1-105-model-answers-english.pdf',
    load: () => import('./pdfCovers/105-model-answers-english'),
  },
  {
// Code 106 repeated-questions model-answers book, Bengali version
// (137 pages: 51 questions that appeared 3+ times + 31 repeated
// short notes). The match is the distinctive file name.
    match: 'dib-part-1-106-repeated-51-model-answers-bengali.pdf',
    load: () => import('./pdfCovers/106-repeated'),
  },
  {
// Code 105 repeated-questions revision notes book, English version
// (23 pages: 13 main topics + 2 short notes that appeared 3+ times,
// May 2023 - May 2026). The match is the distinctive file name.
    match: 'dib-part-1-105-repeated-questions-notes-english.pdf',
    load: () => import('./pdfCovers/105-repeated-notes'),
  },
  {
// Code 103 repeated-questions model-answers book, Bengali version
// (116 pages: 35 main questions that appeared 3+ times + 17 repeated
// short notes, sessions Sep 2016 - May 2026). The match is the distinctive file name.
    match: 'dib-part-1-103-repeated-52-model-answers-bengali.pdf',
    load: () => import('./pdfCovers/103-repeated'),
  },
  {
// Code 104 repeated-questions model-answers book, Bengali version
// (101 pages: 27 main questions that appeared 3+ times + 12 repeated
// short notes, sessions Sep 2016 - May 2026). The match is the distinctive file name.
    match: 'dib-part-1-104-repeated-model-answers-bengali.pdf',
    load: () => import('./pdfCovers/104-repeated'),
  },
  {
// Code 106 model-answers book, year-wise 2023-2025 (291 pages: 42 main
// questions + 48 short notes, 6 papers May 2023 - Nov 2025, 2025 first).
// Attached to the article dib-part-1-106-model-answers-2023-2025; the
// match is the distinctive file name.
    match: 'dib-part-1-106-model-answers-2025-2024-2023.pdf',
    load: () => import('./pdfCovers/106-model-answers-2023-2025'),
  },
  {
// Code 101 model-answers book, Alternative Financial System (316 pages:
// 26 main topics at 3+ times + 17 short-note families at 3+, 14 AFS
// sessions Apr 2018 - May 2026). Attached to the article
// dib-part-1-101-alternative-financial-system-model-answers; the
// match is the distinctive file name.
    match: 'dib-part-1-101-alternative-financial-system-model-answers-v1.pdf',
    load: () => import('./pdfCovers/101-model-answers'),
  },
  {
// Code 102 topic-wise complete guide, Bengali version (316 pages:
// 40 topics in 12 chapters + 69 short-note units, 17 sessions
// Sep 2016 - May 2026). Attached to the article
// dib-part-1-102-topic-wise-guide; the match is the distinctive
// file name, so it covers both the article and library copies.
    match: 'dib-part-1-102-topic-wise-guide.pdf',
    load: () => import('./pdfCovers/102-topic-wise-guide'),
  },
  {
    // Code 103 topic-wise complete guide, Bengali version (580 pages:
    // 40 topics in 10 chapters + 29 short-note units, 17 sessions
    // Sep 2016 - May 2026). Attached to the article
    // dib-part-1-103-topic-wise-guide; the match is the distinctive
    // file name, so it covers both the article and library copies.
    match: 'dib-part-1-103-topic-wise-guide.pdf',
    load: () => import('./pdfCovers/103-topic-wise-guide'),
  },
  {
    // Code 104 topic-wise complete guide, Bengali version (500 pages:
    // 36 topics in 12 chapters + 23 short-note units, 17 sessions
    // Sep 2016 - May 2026). Attached to the article
    // dib-part-1-104-topic-wise-guide; the match is the distinctive
    // file name, so it covers both the article and library copies.
    match: 'dib-part-1-104-topic-wise-guide.pdf',
    load: () => import('./pdfCovers/104-topic-wise-guide'),
  },
  {
    // Code 101 repeated model answers, Bengali version (206 pages:
    // 26 questions in 11 chapters + 17 short notes, 14 sessions
    // Apr 2018 - May 2026). Attached to the article
    // dib-part-1-101-repeated-model-answers; the match is the distinctive
    // file name, so it covers both the article and library copies.
    match: 'dib-part-1-101-repeated-model-answers.pdf',
    load: () => import('./pdfCovers/101-repeated-model-answers-bn'),
  },
  {
    // Code 106 topic-wise complete guide, Bengali version (511 pages:
    // 53 topics in 14 chapters + 10 short-note units, 17 sessions
    // Sep 2016 - May 2026). Attached to the article
    // dib-part-1-106-topic-wise-guide; the match is the distinctive
    // file name, so it covers both the article and library copies.
    match: 'dib-part-1-106-topic-wise-guide.pdf',
    load: () => import('./pdfCovers/106-topic-wise-guide'),
  },
];

// Cover/first-page images for a PDF, or [] when none was generated.
// Callers must render the styled placeholder in that case.
export async function loadPdfCoverImages(pdfUrl?: string | null): Promise<string[]> {
  if (!pdfUrl) return [];
  const entry = PDF_COVER_LOADERS.find((e) => pdfUrl.includes(e.match));
  if (!entry) return [];
  try {
    const mod = await entry.load();
    return mod.default;
  } catch {
    return [];
  }
}
