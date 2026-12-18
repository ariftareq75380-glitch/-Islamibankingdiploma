/**
 * Vercel Serverless Function: per-article Open Graph tags for social crawlers.
 *
 * Social preview crawlers (WhatsApp, Facebook, X, Telegram, LinkedIn, Slack)
 * do not run JavaScript, so for this client-side React SPA they only ever see
 * index.html's generic OG tags. vercel.json rewrites /diploma/:slug requests
 * from those crawlers to this function, which returns a minimal HTML document
 * carrying the article's own title, description and cover image. The article
 * body also carries the first ~600 words of the article text with its
 * headings (GEO fix, 5 Dec 2026 — AI crawlers that do not run JS must be
 * able to quote the articles), a visible published/updated line, and the
 * same "আরও পড়ুন" related-reading links the SPA shows
 * (from server-data/relatedLinks.js), and the home body carries the same "আরও দেখুন"
 * links as the homepage block — so the internal links Googlebot sees match
 * what visitors see.
 *
 * Search crawlers (Googlebot, Bingbot) and AI answer-engine crawlers
 * (GPTBot, ClaudeBot, PerplexityBot) are rewritten here too, for the same
 * reason: they must see the article's own title, canonical and Article +
 * BreadcrumbList JSON-LD in the raw HTML, instead of the identical homepage
 * shell every article would otherwise serve. Humans never reach this
 * function: the rewrite only matches crawler User-Agents, and everyone else
 * gets the SPA shell.
 *
 * Social crawlers sharing a /articles/:slug deep link (the SPA serves
 * article deep links at /articles/:slug as well as /diploma/:slug) are
 * rewritten to /api/og?slug=<slug>&section=articles: the article's own
 * title, description and cover are returned with the /articles/<slug>
 * URL, matching the SPA's own canonical for that path. The static routes
 * /diploma, /pdf-library, /previous-questions and /articles are likewise
 * rewritten for social crawlers (not just search crawlers), so shares of
 * those pages get their STATIC_PAGES title/description instead of the
 * generic site card.
 *
 * The same function also serves /faq to search crawlers (vercel.json
 * rewrites /faq for Googlebot/Bingbot to /api/og?faq=1). It returns the
 * FAQ page's own title and FAQPage JSON-LD built from server-data/faqData.js —
 * a plain JS module generated from src/data/faq.json, the same source
 * FaqSection.tsx renders — with the questions and answers visible in
 * the body so the markup matches what a visitor sees.
 *
 * It also serves the main non-article routes to search crawlers
 * (vercel.json rewrites them for Googlebot/Bingbot and the AI crawlers
 * to /api/og?page=<route>).
 * Those routes otherwise serve index.html with a hardcoded homepage
 * canonical and generic title — Google listed 17 of them as "Discovered –
 * currently not indexed" — so each gets its own title, description,
 * self-canonical and WebPage + BreadcrumbList JSON-LD here, from the
 * STATIC_PAGES table below. The homepage and /about also carry the
 * shared Organization entity node (organizationJsonLd — same block the
 * Article publisher uses), with the real brand logo. Titles match the
 * Bengali titles the SPA sets for the same routes (src/App.tsx), except
 * where the SPA only has the generic UPPERCASE fallback — those get a
 * proper Bengali title here.
 *
 * And it serves the subject hub pages (/subject/101 ... /subject/206) to
 * search + social crawlers (vercel.json rewrites /subject/:code for those
 * UAs to /api/og?subject=<code>). Each hub gets its own title,
 * description, self-canonical, WebPage + BreadcrumbList + FAQPage JSON-LD
 * (the 5 FAQs from src/data/subjectFaqs.ts, the same source the SPA
 * renders) and a visible body with the hub's 4 boxes' real outbound
 * links, derived from the live articles with the SPA's own slug/tag
 * mapping (server-data/subjectHubs.js, bundled from src/data/subjects.ts).
 * Before this, Googlebot got the SPA fallback for hubs and the FAQPage
 * JSON-LD was client-side only, so the 12 hubs sat in "Discovered –
 * currently not indexed" with nothing to crawl.
 * The homepage itself is served the same way (vercel.json routes /
 * for Googlebot/Bingbot and the AI crawlers to /api/og?page=home): the 'home' entry carries
 * the site title and the live meta description, plus a visible body
 * (buildHomeBody) with the hero's own H1, intro and links, so non-JS
 * crawlers see the heading and text a human visitor sees.
 *
 * NOTE: the homepage rule lives in `routes`, not `rewrites` — Vercel
 * gives the filesystem precedence over `rewrites`, and `/` maps to the
 * real index.html, so a `rewrites` rule for `/` never fires (verified
 * live 2026-11-28: the rewrite was deployed yet Googlebot still got
 * the SPA shell). `routes` are evaluated before the filesystem, so the
 * rule there works. The other 14 static routes stay in `rewrites`
 * because no real file exists at those paths.
 *
 * Unknown URLs are hard 404s here, never the generic site card: an
 * unknown article slug (lookup completed, 0 rows), an unknown subject
 * code, an unknown ?page= value, or a malformed slug returns status 404
 * with a noindex page and no canonical (sendNotFound). A failed Supabase
 * lookup still falls through to the generic 200, so a backend hiccup
 * never 404s a real article for crawlers. Human browsers get their 404
 * from Vercel itself: vercel.json no longer rewrites unknown paths to
 * /index.html, so they serve the branded public/404.html with a 404.
 *
 * Plain JavaScript on purpose: no TypeScript transpilation step is involved
 * in building this function.
 */

import { faqData } from '../server-data/faqData.js';
import { relatedLinks } from '../server-data/relatedLinks.js';
import {
  PRAYER_DISTRICTS,
  getDistrict,
  isPrayerDistrictId,
  getDhakaParts,
  getDayTimes,
  getRamadanCalendar2027,
  formatTimeBn,
  formatFastDurationBn,
  getGregorianLineBn,
  getHijriLineBn,
  PRAYER_FAQS,
  RAMADAN_FAQS,
} from '../server-data/ramadanTimes.js';
import {
  getSubjectByCode,
  getSubjectFaqs,
  subjectQuestionBankArticles,
  subjectModelAnswerArticles,
  subjectGuideArticles,
  DIPLOMA_GUIDE_SLUG,
  getBookBadges,
  getBookDescriptor,
  bookTypeLabel,
} from '../server-data/subjectHubs.js';
import { duas, getDuaBySlug, isDuaSlug } from '../server-data/duaData.js';
import { getTodayHadiths } from '../server-data/dailyHadithData.js';
import { bisoyTopics, bisoyIndex, getBisoyTopicBySlug, isBisoyTopicSlug } from '../server-data/bisoyData.js';
import { islamicNames, getLetterPages, getNamesByGender, getNamesByGenderLetter, genderLabel, letterPageTitle, isLetterPage } from '../server-data/namesData.js';
import { hajjHub, hajjSteps, getHajjStepBySlug, isHajjStepSlug, getPrevHajjStep, getNextHajjStep } from '../server-data/hajjData.js';
import { examMeta, getExamMetaBySlug, isExamSlug } from '../server-data/examData.js';
import { medhaBooks, getMedhaBookBySlug, isMedhaSlug } from '../server-data/medhaData.js';
import { BRAND_IMAGE_JPG_BASE64, BRAND_ICON_PNG_BASE64 } from '../server-data/brandImage.js';
import { HPSM_COVER_JPG_BASE64 } from '../server-data/hpsmCoverImage.js';

const SITE_URL = 'https://islamibankingdiploma-4f7m.vercel.app';
const SUPABASE_URL = 'https://cdgkjgjltlrihipnvpxb.supabase.co';
// Public publishable key (already public: embedded in the live JS bundle).
const SUPABASE_KEY = 'sb_publishable_LOWfR5rUGwFsaj68oam1Mw_B2zwlyCF';

const SITE_TITLE = 'ইসলামী ব্যাংকিং ডিপ্লোমা | Islami Banking Diploma';
const SITE_DESCRIPTION =
  'ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB) পরীক্ষার বিগত বছরের প্রশ্ন, সমাধান, স্টাডি নোটস এবং ইসলামী অর্থনীতির পূর্ণাঙ্গ উন্মুক্ত পিডিএফ পাঠাগার।';
const SITE_IMAGE = `${SITE_URL}/api/og?image=brand`;
const SITE_IMAGE_WIDTH = 1200;
const SITE_IMAGE_HEIGHT = 630;
// Exam cover: a student taking an exam in a room (vector, 1200x630).
// /exam and /exam/<slug> use this instead of the homepage hero, so the
// exam share card no longer shows the homepage cover.
const EXAM_IMAGE = `${SITE_URL}/images/exam-cover.jpg`;
const EXAM_IMAGE_WIDTH = 1200;
const EXAM_IMAGE_HEIGHT = 630;

// Per-route title + description for the main non-article routes, served to
// search crawlers via /api/og?page=<route> (see the vercel.json rewrites).
// Titles follow the SPA's own title style ("<Page> | ইসলামী ব্যাংকিং
// ডিপ্লোমা"); descriptions are each page's own one-line summary.
// The 'home' entry is the root route (vercel.json `routes` / for
// Googlebot/Bingbot to /api/og?page=home — it must be a `routes` rule,
// not a `rewrites` rule, because the filesystem (real index.html)
// takes precedence over `rewrites`): its description is the live
// 154-char meta description from index.html, and it also gets a visible
// body (buildHomeBody) so non-JS crawlers see the H1 and intro.
const STATIC_PAGES = {
  home: {
    title: SITE_TITLE,
    description:
      'Free PDF library & research hub for Diploma in Islamic Banking (DIB) — previous year questions, model answers, study notes and bilingual banking articles.',
  },
  diploma: {
    title: 'ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB) | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'DIB পার্ট ১ ও পার্ট ২-এর সব আর্টিকেল, মডেল উত্তর, স্টাডি নোট ও পরীক্ষার প্রস্তুতির উপকরণ — এক জায়গায়।',
  },
  'pdf-library': {
    title: 'পাঠাগার | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ডিআইবি পরীক্ষার সব পিডিএফ বই, মডেল উত্তর ও স্টাডি নোটের উন্মুক্ত পাঠাগার — বিনামূল্যে ডাউনলোড করুন।',
  },
  'previous-questions': {
    title: 'বিগত বছরের প্রশ্ন | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'DIB পরীক্ষার বিগত বছরের প্রশ্নপত্র — সেশন অনুযায়ী সাজানো, মডেল উত্তরসহ।',
  },
  'mock-test': {
    title: 'মক টেস্ট | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'DIB পরীক্ষার প্রস্তুতি যাচাই করুন মক টেস্ট দিয়ে — প্রশ্ন, উত্তর ও ব্যাখ্যাসহ।',
  },
  articles: {
    title: 'আর্টিকেল ও কলাম | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ইসলামী ব্যাংকিং, ইসলামী অর্থনীতি ও ফিকহ নিয়ে প্রবন্ধ ও কলাম — যাচাই করা তথ্যসহ।',
  },
  about: {
    title: 'আমাদের সম্পর্কে | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ইসলামী ব্যাংকিং ডিপ্লোমা — DIB পরীক্ষার্থীদের জন্য উন্মুক্ত পাঠাগার। এই সাইট সম্পর্কে জানুন।',
  },
  banking: {
    title: 'ইসলামী ব্যাংকিং | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ইসলামী ব্যাংকিংয়ের মূলনীতি, পণ্য ও সেবা, বিএফআইইউ সার্কুলার এবং ব্যাংকিং পরীক্ষার প্রস্তুতি।',
  },
  contact: {
    title: 'যোগাযোগ ও ফিডব্যাক | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'প্রশ্ন, পরামর্শ বা ফিডব্যাক পাঠান — ইসলামী ব্যাংকিং ডিপ্লোমা টিমের সঙ্গে যোগাযোগ করুন।',
  },
  disclaimer: {
    title: 'আইনি দায়মুক্তি ও ঘোষণা | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'এই সাইটের তথ্যের ব্যবহার, দায়মুক্তি ও পরীক্ষার সততা সংক্রান্ত ঘোষণা।',
  },
  'fiqh-fatwa': {
    title: 'ফিকহ ও ফতোয়া | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ইসলামী ব্যাংকিং ও দৈনন্দিন জীবনের ফিকহি মাসয়ালা ও ফতোয়া — দলিলসহ।',
  },
  'islamic-studies': {
    title: 'ইসলামিক স্টাডিজ | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ইসলামিক স্টাডিজের আর্টিকেল, নোট ও অধ্যয়ন উপকরণ — কুরআন, হাদীস ও ইসলামী জ্ঞান।',
  },
  privacy: {
    title: 'Privacy Policy ও সেবার শর্তাবলী | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description: 'এই সাইটের গোপনীয়তা নীতি ও সেবার শর্তাবলী।',
  },
  'quran-hadith': {
    title: 'কুরআন ও হাদীস | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'কুরআন ও হাদীসের আয়াত ও বাণী — বিষয়ভিত্তিক সংকলন, অনুবাদ ও ব্যাখ্যাসহ।',
  },
  // Added 4 Dec 2026 (audit SEO-2): the 5 sitemap pages that had no
  // prerender — crawlers got the generic shell + homepage canonical.
  // Titles/descriptions match the SPA's own updateSEOMetadata calls.
  quiz: {
    title: 'আজকের কুইজ | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'প্রতিদিন ৩টি সহজ প্রশ্ন — ইসলাম, যাকাত ও ইসলামী ব্যাংকিং নিয়ে। সঠিক হলে অভিনন্দন, ভুল হলে সঠিক উত্তরটাই শিখে নিন।',
  },
  'job-circulars': {
    title: 'নিয়োগ বিজ্ঞপ্তি | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'সরকারি চাকরি ও শিক্ষা খাতের চলমান নিয়োগ বিজ্ঞপ্তি — পদ, পদসংখ্যা, আবেদনের শেষ তারিখ ও অফিসিয়াল আবেদনের লিংকসহ এক নজরে।',
  },
  'education-news': {
    title: 'শিক্ষা সংবাদ | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'এনটিআরসিএ শিক্ষক নিবন্ধন ও নিয়োগ, পরীক্ষার তারিখ, ফলাফল, বিজ্ঞপ্তি এবং শিক্ষা বিষয়ক যাচাই করা খবর — সহজ বাংলায়, উৎসসহ।',
  },
  'zakat-calculator': {
    title: 'যাকাত ক্যালকুলেটর (Zakat Calculator) | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'আপনার সম্পদের পরিমাণ লিখে নিসাব অনুযায়ী যাকাতের আনুমানিক হিসাব জানুন। নিসাবের টাকার মূল্য আপনার দেওয়া দামের ভিত্তিতে হিসাব হয়।',
  },
  'submit-article': {
    title: 'লেখা পাঠান | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'ইসলামী ব্যাংকিং, ইসলামী অর্থনীতি ও ফিকহ নিয়ে আপনার লেখা পাঠান — এডিটোরিয়াল টিম রিভিউ করে সাইটে প্রকাশ করবে।',
  },
};

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

function escapeAttr(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function trimDescription(text, max = 155) {
  const chars = Array.from(text.trim().replace(/\s+/g, ' '));
  if (chars.length <= max) return chars.join('');
  const cut = chars.slice(0, max - 1).join('');
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut) + '…';
}

/**
 * Pick a crawler-safe cover image. WhatsApp does not reliably render base64
 * data URIs or .webp images, so those fall back to the site JPG. Relative
 * paths are absolutized first; unknown formats fall back too.
 *
 * Local thumbs ship as both .svg (in-repo source, what the SPA uses) and
 * .jpg (generated 1200x630, Facebook/WhatsApp-safe). Social crawlers do
 * not render SVG, so an .svg og:image shows the generic card — the .jpg
 * is always preferred for a /images/thumbs/ cover, with the SVG kept as
 * the stored cover / fallback source in the repo. Every
 * /images/thumbs/*.svg has a same-name .jpg (38/38 as of Dec 2026);
 * keep them in sync when adding a cover, or the og:image will 404 —
 * this function cannot check the file at runtime (serverless).
 *
 * Same rule for same-origin /images/*.webp covers (the default banner
 * and the category images): WhatsApp does not reliably render .webp
 * og:images, so the same-name .jpg twin is served instead. Every
 * /images/*.webp ships with a same-name .jpg (4/4 as of Dec 2026) —
 * 19 live articles carry the default banner .webp as their cover, and
 * without this swap they all fell back to the generic site hero image,
 * so their share cards looked like the homepage card. Remote
 * (e.g. Supabase-hosted) .webp covers have no .jpg twin and are left
 * to the fallback.
 */
const THUMB_IMAGE_WIDTH = 1200;
const THUMB_IMAGE_HEIGHT = 630;

function pickImage(cover) {
  let candidate = (cover || '').trim();
  if (!candidate || candidate.startsWith('data:')) {
    return { url: SITE_IMAGE, width: SITE_IMAGE_WIDTH, height: SITE_IMAGE_HEIGHT };
  }
  if (candidate.startsWith('/')) {
    candidate = SITE_URL + candidate;
  }
  const clean = candidate.split(/[?#]/)[0];
  // HPSM cover JPG is stored as base64 (binary push unsupported) and
  // served from this function; its SVG thumb has no .jpg twin in repo.
  if (/\/images\/thumbs\/hpsm-hire-purchase-shirkatul-melk-kivabe-kore\.svg$/i.test(clean)) {
    return {
      url: `${SITE_URL}/api/og?image=hpsm-cover`,
      width: THUMB_IMAGE_WIDTH,
      height: THUMB_IMAGE_HEIGHT,
    };
  }
  if (/^https?:\/\/.+\/images\/thumbs\/[^/]+\.svg$/i.test(clean)) {
    return {
      url: candidate.replace(/\.svg(?=[?#]|$)/i, '.jpg'),
      width: THUMB_IMAGE_WIDTH,
      height: THUMB_IMAGE_HEIGHT,
    };
  }
  // Same-origin /images/*.webp → same-name .jpg (see the note above).
  // No dims here: the twin's size is not known to this function, and
  // no dims is safer than wrong dims.
  if (clean.startsWith(`${SITE_URL}/images/`) && /\.webp$/i.test(clean)) {
    return { url: candidate.replace(/\.webp(?=[?#]|$)/i, '.jpg') };
  }
  if (/^https?:\/\/.+\.(jpe?g|png)$/i.test(clean)) {
    // A generated thumb JPG has known 1200x630 dims; any other JPG/PNG
    // keeps the old behaviour (no dims rather than wrong dims).
    if (/\/images\/thumbs\/[^/]+\.jpe?g$/i.test(clean)) {
      return { url: candidate, width: THUMB_IMAGE_WIDTH, height: THUMB_IMAGE_HEIGHT };
    }
    return { url: candidate };
  }
  return { url: SITE_IMAGE, width: SITE_IMAGE_WIDTH, height: SITE_IMAGE_HEIGHT };
}

/**
 * The site's Organization entity — one shared block, used as the Article
 * publisher and as a standalone node on the homepage and /about, so the
 * entity data stays identical everywhere crawlers see it. Logo is the
 * real brand mark (public/logo.svg — the Navbar logo and favicon).
 * No sameAs: the site code links to no Facebook (or other social)
 * profile, so none is claimed here rather than inventing one.
 */
function organizationJsonLd() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Islami Banking Diploma',
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/logo.svg`,
    },
  };
}

/**
 * Build the Article + BreadcrumbList JSON-LD for one article, mirroring the
 * client-side schema in src/utils/seo.ts (same breadcrumb trail, same
 * author default). datePublished comes only from the article's real date —
 * if the article has no date, the field is omitted rather than invented.
 * The JSON is escaped so a `</script>` inside a title or description can
 * never break out of the script tag.
 */
function buildArticleJsonLd({ title, description, pageUrl, imageUrl, author, datePublished, dateModified, section }) {
  const article = {
    '@type': 'Article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': pageUrl,
    },
    headline: title,
    description,
    image: [imageUrl],
    author: {
      '@type': 'Person',
      name: author || 'Admin',
    },
    publisher: organizationJsonLd(),
  };
  if (datePublished) {
    article.datePublished = datePublished;
    article.dateModified = dateModified || datePublished;
  }
  // Breadcrumb trail follows the section the article was requested
  // under: /diploma/<slug> trails through the DIB hub, /articles/<slug>
  // trails through the articles list.
  const sectionCrumb =
    section === 'articles'
      ? {
          '@type': 'ListItem',
          position: 2,
          name: 'আর্টিকেল ও কলাম',
          item: `${SITE_URL}/articles`,
        }
      : {
          '@type': 'ListItem',
          position: 2,
          name: 'ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB)',
          item: `${SITE_URL}/diploma`,
        };
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
      sectionCrumb,
      { '@type': 'ListItem', position: 3, name: title, item: pageUrl },
    ],
  };
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [article, breadcrumb],
  }).replace(/<\//g, '<\\/');
  return json;
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Build the FAQPage JSON-LD for /faq from server-data/faqData.js (generated from
 * src/data/faq.json — the same source FaqSection.tsx renders).
 * Bengali is used: it is the site's default language and the version a
 * first-load visitor sees. The JSON is escaped the same way as the
 * Article JSON-LD so a `</script>` inside an answer can never break out.
 */
function buildFaqJsonLd() {
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqData.map((item) => ({
      '@type': 'Question',
      name: item.questionBn,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answerBn,
      },
    })),
  }).replace(/<\//g, '<\\/');
  return json;
}

/**
 * Visible FAQ content for the /faq crawler page, so the FAQPage markup is
 * backed by the same questions and answers a visitor sees (Bengali, the
 * site's default language). Newlines in answers become line breaks.
 */
function buildFaqBody() {
  const items = faqData
    .map(
      (item) =>
        `      <h2>${escapeHtml(item.questionBn)}</h2>\n      <p>${escapeHtml(item.answerBn).replace(/\n/g, '<br />')}</p>`,
    )
    .join('\n');
  return `    <h1>ডিআইবি পরীক্ষা ও প্রস্তুতি সংক্রান্ত প্রশ্নোত্তরি</h1>\n${items}\n    <p><a href="${SITE_URL}/faq">FAQ | ইসলামী ব্যাংকিং ডিপ্লোমা</a></p>`;
}

/**
 * Prayer-times pages for crawlers: WebPage + BreadcrumbList + FAQPage.
 * FAQ answers are the same Bengali strings the SPA shows
 * (server-data/ramadanTimes.js — the single source of truth for both).
 */
function buildPrayerJsonLd({ title, description, pageUrl, breadcrumbName, faqs }) {
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': pageUrl,
        name: title,
        description,
        url: pageUrl,
        inLanguage: ['bn', 'en'],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  }).replace(/<\//g, '<\\/');
  return json;
}

function buildPrayerBody({ district, parts, times, pageUrl }) {
  const dateLine = getGregorianLineBn(parts.y, parts.m, parts.d);
  const hijriLine = getHijriLineBn(parts.y, parts.m, parts.d);
  const rows = [
    ['ফজর', formatTimeBn(times.fajr), 'সেহরির শেষ সময়'],
    ['সূর্যোদয়', formatTimeBn(times.sunrise), ''],
    ['যোহর', formatTimeBn(times.dhuhr), ''],
    ['আসর (হানাফী)', formatTimeBn(times.asr), ''],
    ['মাগরিব', formatTimeBn(times.maghrib), 'ইফতারের সময়'],
    ['এশা', formatTimeBn(times.isha), ''],
  ];
  const rowsHtml = rows
    .map(([label, time, note]) => `      <tr><td>${escapeHtml(label)}</td><td>${escapeHtml(time)}</td><td>${escapeHtml(note)}</td></tr>`)
    .join('\n');
  const faqsHtml = PRAYER_FAQS.map(
    (f) => `      <h2>${escapeHtml(f.q)}</h2>\n      <p>${escapeHtml(f.a)}</p>`,
  ).join('\n');
  // Links to every district page, grouped by division — crawler
  // discovery for all 64 /namaz-somoy/:district pages.
  const isCityPage = pageUrl !== `${SITE_URL}/namaz-somoy`;
  const heading = isCityPage
    ? `${escapeHtml(district.nameBn)} জেলার নামাজের সময়, সেহরি ও ইফতারের সময়`
    : `আজকের নামাজের সময় ${escapeHtml(district.nameBn)} | সেহরি ও ইফতারের সময়`;
  const divisionOrder = [...new Set(PRAYER_DISTRICTS.map((d) => d.divisionBn))];
  const districtLinks = divisionOrder
    .map((div) => {
      const items = PRAYER_DISTRICTS.filter((d) => d.divisionBn === div && d.id !== district.id)
        .map((d) => `      <li><a href="${SITE_URL}/namaz-somoy/${d.id}">${escapeHtml(d.nameBn)} জেলার নামাজের সময়</a></li>`)
        .join('\n');
      return items ? `    <h2>${escapeHtml(div)} বিভাগ</h2>\n    <ul>\n${items}\n    </ul>` : '';
    })
    .filter(Boolean)
    .join('\n');
  return `    <h1>${heading}</h1>
    <p>${escapeHtml(dateLine)} • ${escapeHtml(hijriLine)}</p>
    <h2>সেহরি ও ইফতার — ${escapeHtml(district.nameBn)}</h2>
    <p>সেহরির শেষ সময়: <strong>${escapeHtml(formatTimeBn(times.sehriEnd))}</strong> • ইফতারের সময়: <strong>${escapeHtml(formatTimeBn(times.iftar))}</strong></p>
    <table>
${rowsHtml}
    </table>
    <p>হিসাবের পদ্ধতি: ফজর ও এশা ১৮ ডিগ্রি (কারাচি পদ্ধতি), আসর হানাফী মাযহাব, সময় অঞ্চল এশিয়া/ঢাকা। সেহরির শেষ সময় = ফজর শুরু; ইফতার = মাগরিব (সূর্যাস্ত)। ইসলামিক ফাউন্ডেশনের প্রকাশিত সময়সূচিতে সামান্য সতর্কতামূলক ব্যবধান রাখা হয় — চূড়ান্ত হিসাবে নিজ এলাকার মসজিদ বা ইসলামিক ফাউন্ডেশনের সময়সূচি অনুসরণ করুন। এই পেজের সময় ইসলামিক ফাউন্ডেশনের অফিসিয়াল চার্ট নয়।</p>
    <h2>অন্যান্য জেলা</h2>
${districtLinks}
    <p><a href="${SITE_URL}/ramadan-calendar-2027">রমজান ক্যালেন্ডার ২০২৭ — ৩০ দিনের সেহরি ও ইফতার</a></p>
${faqsHtml}
    <p><a href="${escapeAttr(pageUrl)}">আজকের নামাজের সময় ${escapeHtml(district.nameBn)}</a></p>`;
}

/**
 * Dua library pages for crawlers: WebPage + BreadcrumbList + FAQPage
 * (the dua's own FAQs). The hub gets WebPage + BreadcrumbList only —
 * it has no real FAQs of its own. Grading strings are shown exactly as
 * stored in server-data/duaData.js (disputed gradings are never simplified to
 * "সহিহ"); a null hisnulMuslimNo shows no number at all.
 */
function buildDuaJsonLd({ title, description, pageUrl, breadcrumbName, faqs, isHub }) {
  const graph = [
    {
      '@type': 'WebPage',
      '@id': pageUrl,
      name: title,
      description,
      url: pageUrl,
      inLanguage: ['bn', 'en'],
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: isHub
        ? [
            { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
          ]
        : [
            { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'দোয়ার ভান্ডার', item: `${SITE_URL}/dua` },
            { '@type': 'ListItem', position: 3, name: breadcrumbName, item: pageUrl },
          ],
    },
  ];
  if (!isHub && faqs && faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/<\//g, '<\\/');
  return json;
}

function buildDuaHubBody({ pageUrl }) {
  const categories = [...new Set(duas.map((d) => d.category))];
  const groupsHtml = categories
    .map((cat) => {
      const items = duas
        .filter((d) => d.category === cat)
        .map(
          (d) =>
            `      <li><a href="${SITE_URL}/dua/${d.slug}">${escapeHtml(d.titleBn)}</a> — ${escapeHtml(d.sourceCollection)} ${escapeHtml(d.sourceNumber)}</li>`,
        )
        .join('\n');
      return `    <h2>${escapeHtml(cat)}</h2>\n    <ul>\n${items}\n    </ul>`;
    })
    .join('\n');
  return `    <h1>দোয়ার ভান্ডার | প্রতিদিনের দোয়া, আরবি, উচ্চারণ ও অর্থসহ</h1>
    <p>প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের ${duas.length}টি যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।</p>
${groupsHtml}
    <p><a href="${escapeAttr(pageUrl)}">দোয়ার ভান্ডার</a></p>`;
}

function buildDuaBody({ dua, pageUrl }) {
  const hisnul = dua.hisnulMuslimNo !== null ? ` • হিসনুল মুসলিম ${dua.hisnulMuslimNo}` : '';
  const faqsHtml = (dua.faqs || [])
    .map((f) => `      <h2>${escapeHtml(f.q)}</h2>\n      <p>${escapeHtml(f.a)}</p>`)
    .join('\n');
  const sameCategory = duas.filter((d) => d.slug !== dua.slug && d.category === dua.category);
  const rest = duas.filter((d) => d.slug !== dua.slug && d.category !== dua.category);
  const related = [...sameCategory, ...rest].slice(0, 3);
  const relatedHtml = related
    .map((d) => `      <li><a href="${SITE_URL}/dua/${d.slug}">${escapeHtml(d.titleBn)}</a></li>`)
    .join('\n');
  return `    <h1>${escapeHtml(dua.titleBn)} | দোয়ার ভান্ডার</h1>
    <p>${escapeHtml(dua.arabic)}</p>
    <h2>উচ্চারণ</h2>
    <p>${escapeHtml(dua.transliteration)}</p>
    <h2>অর্থ</h2>
    <p>${escapeHtml(dua.meaning)}</p>
    <h2>উৎস ও মান</h2>
    <p>${escapeHtml(dua.sourceCollection)} ${escapeHtml(dua.sourceNumber)} — ${escapeHtml(dua.sourceGrading)}${escapeHtml(hisnul)}</p>
    <h2>কখন পড়বেন</h2>
    <p>${escapeHtml(dua.whenToRead)}</p>${dua.fazilat ? `\n    <h2>ফজিলত</h2>\n    <p>${escapeHtml(dua.fazilat)}</p>` : ''}
${faqsHtml}
    <h2>আরও দোয়া</h2>
    <ul>
${relatedHtml}
    </ul>
    <p><a href="${SITE_URL}/dua">দোয়ার ভান্ডারে ফিরুন</a></p>
    <p><a href="${escapeAttr(pageUrl)}">${escapeHtml(dua.titleBn)}</a></p>`;
}

/**
 * Islamic names pages for crawlers: WebPage + BreadcrumbList (reuses
 * buildHadithJsonLd — it is generic). Meanings/Arabic are shown exactly
 * as stored in server-data/namesData.js; a null source shows no source line at
 * all, instead of a guessed one.
 */
function buildNamesHubBody({ pageUrl }) {
  const boys = getNamesByGender('chele').length;
  const girls = getNamesByGender('meye').length;
  const letterLinks = getLetterPages()
    .map(
      (pg) =>
        `      <li><a href="${SITE_URL}/islamic-names/${pg.gender}/${pg.letterSlug}">${escapeHtml(letterPageTitle(pg.gender, pg.letter))}</a> — ${pg.count}টি নাম</li>`,
    )
    .join('\n');
  return `    <h1>ইসলামিক নাম | ছেলে ও মেয়েদের অর্থসহ ইসলামিক নামের তালিকা</h1>
    <p>ছেলে ও মেয়েদের ${islamicNames.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ। ${boys}টি ছেলেদের নাম ও ${girls}টি মেয়েদের নাম।</p>
    <h2>ছেলেদের ইসলামিক নাম</h2>
    <p><a href="${SITE_URL}/islamic-names/chele">ছেলেদের সব নাম দেখুন</a></p>
    <h2>মেয়েদের ইসলামিক নাম</h2>
    <p><a href="${SITE_URL}/islamic-names/meye">মেয়েদের সব নাম দেখুন</a></p>
    <h2>অক্ষর দিয়ে খুঁজুন</h2>
    <ul>
${letterLinks}
    </ul>
    <p><a href="${escapeAttr(pageUrl)}">ইসলামিক নাম</a></p>`;
}

function buildNamesListBody({ names, pageUrl, backUrl, backLabel }) {
  const itemsHtml = names
    .map(
      (n) =>
        `      <h2>${escapeHtml(n.nameBn)}</h2>\n      <p>${escapeHtml(n.arabic)}</p>\n      <p>অর্থ: ${escapeHtml(n.meaning)}</p>${n.source ? `\n      <p>উৎস: ${escapeHtml(n.source)}</p>` : ''}`,
    )
    .join('\n');
  return `${itemsHtml}
    <p><a href="${escapeAttr(backUrl)}">${escapeHtml(backLabel)}</a></p>
    <p><a href="${escapeAttr(pageUrl)}">ইসলামিক নাম</a></p>`;
}

/**
 * Hajj & Umrah guide pages for crawlers: WebPage + BreadcrumbList +
 * FAQPage (step pages carry their FAQs; the hub carries its own).
 * Content comes from server-data/hajjData.js exactly as stored — references
 * are shown with their verified source, never re-worded; a null
 * arabicBlock shows no Arabic block at all. Dua content is not
 * duplicated here: step pages link out to /dua/<slug> instead.
 */
function buildHajjJsonLd({ title, description, pageUrl, breadcrumbName, faqs, isHub }) {
  const graph = [
    {
      '@type': 'WebPage',
      '@id': pageUrl,
      name: title,
      description,
      url: pageUrl,
      inLanguage: ['bn', 'en'],
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: isHub
        ? [
            { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
          ]
        : [
            { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'হজ্জ ও ওমরাহ গাইড', item: `${SITE_URL}/hajj-umrah` },
            { '@type': 'ListItem', position: 3, name: breadcrumbName, item: pageUrl },
          ],
    },
  ];
  if (faqs && faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/<\//g, '<\\/');
  return json;
}

function buildHajjHubBody({ pageUrl }) {
  const stepsHtml = hajjSteps
    .map(
      (s) =>
        `      <li><a href="${SITE_URL}/hajj-umrah/${s.slug}">${escapeHtml(s.titleBn)}</a> — ${escapeHtml(s.intro)}</li>`,
    )
    .join('\n');
  const faqsHtml = (hajjHub.faqs || [])
    .map((f) => `      <h2>${escapeHtml(f.q)}</h2>\n      <p>${escapeHtml(f.a)}</p>`)
    .join('\n');
  return `    <h1>হজ্জ ও ওমরাহ গাইড | ধাপে ধাপে হজ্জের নিয়ম, দোয়া ও প্রয়োজনীয় তথ্য</h1>
    <p>${escapeHtml(hajjHub.intro)}</p>
    <h2>হজ্জের ধাপক্রম</h2>
    <ol>
${stepsHtml}
    </ol>
    <h2>হজ্জ ২০২৭ — সম্ভাব্য তারিখ</h2>
    <p>${escapeHtml(hajjHub.dates2027)}</p>
    <h2>খরচ কত?</h2>
    <p>${escapeHtml(hajjHub.costNote)}</p>
    <h2>সচরাচর জিজ্ঞাসা</h2>
${faqsHtml}
    <p><a href="${escapeAttr(pageUrl)}">হজ্জ ও ওমরাহ গাইড</a></p>`;
}

function buildHajjStepBody({ step, pageUrl }) {
  const stepsHtml = step.steps
    .map((s, i) => `      <li>${escapeHtml(s)}</li>`)
    .join('\n');
  const arabicHtml = step.arabicBlock
    ? `    <h2>${escapeHtml(step.arabicBlock.label)}</h2>
    <p>${escapeHtml(step.arabicBlock.arabic)}</p>
    <p>${escapeHtml(step.arabicBlock.transliteration)}</p>
    <p>${escapeHtml(step.arabicBlock.meaning)}</p>
    <p>উৎস: ${escapeHtml(step.arabicBlock.source)}</p>`
    : '';
  const refsHtml = (step.references || [])
    .map(
      (r) =>
        `${r.arabic ? `      <p>${escapeHtml(r.arabic)}</p>\n` : ''}      <p>${escapeHtml(r.translation)}</p>\n      <p>উৎস: ${escapeHtml(r.source)}</p>`,
    )
    .join('\n');
  const duasHtml = (step.duaLinks || [])
    .map((d) => `      <li><a href="${SITE_URL}/dua/${d.slug}">${escapeHtml(d.label)}</a></li>`)
    .join('\n');
  const mistakesHtml = step.mistakes
    .map((m) => `      <li>${escapeHtml(m)}</li>`)
    .join('\n');
  const faqsHtml = (step.faqs || [])
    .map((f) => `      <h2>${escapeHtml(f.q)}</h2>\n      <p>${escapeHtml(f.a)}</p>`)
    .join('\n');
  const prev = getPrevHajjStep(step);
  const next = getNextHajjStep(step);
  const navHtml = [
    prev ? `      <li><a href="${SITE_URL}/hajj-umrah/${prev.slug}">আগের ধাপ: ${escapeHtml(prev.shortTitle)}</a></li>` : '',
    next ? `      <li><a href="${SITE_URL}/hajj-umrah/${next.slug}">পরের ধাপ: ${escapeHtml(next.shortTitle)}</a></li>` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return `    <h1>${escapeHtml(step.titleBn)} | হজ্জ ও ওমরাহ গাইড</h1>
    <p>${escapeHtml(step.intro)}</p>
    <h2>যা করতে হবে (ধাপে ধাপে)</h2>
    <ol>
${stepsHtml}
    </ol>
${arabicHtml}
${refsHtml ? `    <h2>কুরআন ও হাদীসের দলিল</h2>\n${refsHtml}` : ''}
${duasHtml ? `    <h2>এই ধাপের দোয়া</h2>\n    <ul>\n${duasHtml}\n    </ul>` : ''}
    <h2>সাধারণ ভুলগুলো</h2>
    <ul>
${mistakesHtml}
    </ul>
${faqsHtml}
    <h2>আরও ধাপ</h2>
    <ul>
${navHtml}
    </ul>
    <p><a href="${SITE_URL}/hajj-umrah">হজ্জ ও ওমরাহ গাইডে ফিরুন</a></p>
    <p><a href="${escapeAttr(pageUrl)}">${escapeHtml(step.titleBn)}</a></p>`;
}

/**
 * Hadith pages for crawlers: WebPage + BreadcrumbList (no FAQPage —
 * these pages have no FAQs). Grading strings are shown exactly as
 * stored in server-data/dailyHadithData.js / server-data/bisoyData.js; a null grading
 * shows no grade at all, and a null translation shows no translation
 * line. Fabricated narrations are dropped, not badged (Ibn Majah 65
 * was removed from the iman topic before publishing).
 */
function buildHadithJsonLd({ title, description, pageUrl, breadcrumbName, isHub, hubName, hubUrl }) {
  const graph = [
    {
      '@type': 'WebPage',
      '@id': pageUrl,
      name: title,
      description,
      url: pageUrl,
      inLanguage: ['bn', 'en'],
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement:
        isHub || !hubName
          ? [
              { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
            ]
          : [
              { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: hubName, item: hubUrl },
              { '@type': 'ListItem', position: 3, name: breadcrumbName, item: pageUrl },
            ],
    },
  ];
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/<\//g, '<\\/');
  return json;
}

function formatHadithSource(h) {
  return h.grading ? `${h.source} — ${h.grading}` : h.source;
}

function buildAjkerHadithBody({ entry, pageUrl }) {
  const itemsHtml = entry.hadiths
    .map(
      (h) => `    <h2>${escapeHtml(h.theme)}</h2>
${h.arabic ? `    <p>${escapeHtml(h.arabic)}</p>` : ''}
    <p>${escapeHtml(h.bengali)}</p>
    <p>${escapeHtml(formatHadithSource(h))}</p>`,
    )
    .join('\n');
  return `    <h1>আজকের হাদীস | ${escapeHtml(entry.date)}</h1>
    <p>প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।</p>
${itemsHtml}
    <p><a href="${SITE_URL}/bisoy-ayat-hadis">বিষয়ভিত্তিক আয়াত ও হাদীস</a></p>
    <p><a href="${escapeAttr(pageUrl)}">আজকের হাদীস</a></p>`;
}

function buildBisoyHubBody({ pageUrl }) {
  const deliveredHtml = bisoyTopics
    .map(
      (t) =>
        `      <li><a href="${SITE_URL}/bisoy-ayat-hadis/${t.slug}">${escapeHtml(t.searchTitle)}</a> — ${t.ayatCount}টি আয়াত · ${t.hadithCount}টি হাদীস</li>`,
    )
    .join('\n');
  const upcomingCount = bisoyIndex.filter((e) => !e.delivered).length;
  return `    <h1>বিষয়ভিত্তিক আয়াত ও হাদীস | ৫৩২টি বিষয়ে কুরআন ও হাদীস</h1>
    <p>বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২টি বিষয়ের সংকলন। ${bisoyTopics.length}টি বিষয় প্রকাশিত, বাকি ${upcomingCount}টি প্রতিদিন একটা করে আসছে। প্রতিটি বিষয়ে কুরআনের আয়াত ও হাদীস, আরবি, অনুবাদ ও যাচাই করা উৎসসহ।</p>
    <h2>প্রকাশিত বিষয়</h2>
    <ul>
${deliveredHtml}
    </ul>
    <p><a href="${escapeAttr(pageUrl)}">বিষয়ভিত্তিক আয়াত ও হাদীস</a></p>`;
}

function buildBisoyTopicBody({ topic, pageUrl }) {
  const sectionsHtml = topic.subtopics
    .map((sub) => {
      const itemsHtml = sub.items
        .map((it) => {
          const source = it.verifiedSource ?? it.source;
          const grade = it.kind === 'hadith' && it.grading ? ` — ${it.grading}` : '';
          return `      <p>${it.arabic ? `${escapeHtml(it.arabic)}` : ''}</p>
${it.translation ? `      <p>${escapeHtml(it.translation)}</p>` : ''}
${source ? `      <p>${escapeHtml(source)}${escapeHtml(grade)}</p>` : ''}`;
        })
        .join('\n');
      return `    <h2>${escapeHtml(sub.heading)}</h2>\n${itemsHtml}`;
    })
    .join('\n');
  const related = bisoyTopics.filter((t) => t.slug !== topic.slug).slice(0, 3);
  const relatedHtml = related
    .map((t) => `      <li><a href="${SITE_URL}/bisoy-ayat-hadis/${t.slug}">${escapeHtml(t.searchTitle)}</a></li>`)
    .join('\n');
  return `    <h1>${escapeHtml(topic.searchTitle)} | বিষয়ভিত্তিক আয়াত ও হাদীস</h1>
${topic.hook ? `    <p>${escapeHtml(topic.hook)}</p>` : ''}
${sectionsHtml}
    <h2>আরও দেখুন</h2>
    <ul>
${relatedHtml}
    </ul>
    <p><a href="${SITE_URL}/bisoy-ayat-hadis">সব বিষয় দেখুন</a></p>
    <p><a href="${escapeAttr(pageUrl)}">${escapeHtml(topic.searchTitle)}</a></p>`;
}

// Latin digits → Bengali digits (og.js has no shared numeral helper;
// the prerendered bodies must read like the rest of the site).
function toBnDigits(value) {
  return String(value).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
}

function buildExamHubBody({ pageUrl }) {
  const examsHtml = examMeta
    .map(
      (e) =>
        `      <li><a href="${SITE_URL}/exam/${e.slug}">${escapeHtml(e.titleBn)}</a> — ${toBnDigits(e.questionCount)}টি প্রশ্ন · ${toBnDigits(e.durationMinutes)} মিনিট · পাস ${toBnDigits(e.passPercent)}%</li>`,
    )
    .join('\n');
  return `    <h1>পরীক্ষা কেন্দ্র | MCQ মক টেস্ট, টাইমার ও মেধাতালিকা</h1>
    <p>যাচাই করা প্রশ্নে MCQ মক টেস্ট — সময় ধরে পরীক্ষা দিন, স্কোর ও সঠিক উত্তর দেখুন, মেধাতালিকায় নিজের জায়গা খুঁজুন। অ্যাকাউন্ট লাগে না।</p>
    <h2>পরীক্ষা</h2>
    <ul>
${examsHtml}
    </ul>
    <p><a href="${escapeAttr(pageUrl)}">পরীক্ষা কেন্দ্র</a></p>`;
}

function buildExamPageBody({ exam, pageUrl }) {
  return `    <h1>${escapeHtml(exam.titleBn)} | পরীক্ষা কেন্দ্র</h1>
    <p>${escapeHtml(exam.descriptionBn)}</p>
    <p>${toBnDigits(exam.questionCount)}টি প্রশ্ন · ${toBnDigits(exam.durationMinutes)} মিনিট · পাস ${toBnDigits(exam.passPercent)}% · নেগেটিভ মার্কিং ${toBnDigits(exam.negativeMarking)}। উৎস: ${escapeHtml(exam.sourceBn)}।</p>
    <p><a href="${SITE_URL}/exam">সব পরীক্ষা দেখুন</a></p>
    <p><a href="${escapeAttr(pageUrl)}">${escapeHtml(exam.titleBn)}</a></p>`;
}

function medhaCoverImage(book) {
  return `https://drive.google.com/thumbnail?id=${book.coverDriveId}&sz=w800`;
}

function buildMedhaHubBody({ pageUrl }) {
  const booksHtml = medhaBooks
    .map(
      (b) =>
        `      <li><img src="${SITE_URL}/images/medha/medha-${b.slug}-cover.svg" alt="${escapeAttr(b.titleBn)} বইয়ের কাভার" width="600" height="849"> <a href="${SITE_URL}/medha/${b.slug}">${escapeHtml(b.titleBn)}</a> — ${toBnDigits(b.pages)} পৃষ্ঠা · ${toBnDigits(b.questions.toLocaleString('en-US'))}টি প্রশ্ন। ${escapeHtml(b.descriptionBn)}</li>`,
    )
    .join('\n');
  return `    <h1>মেধা সিরিজ — বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ফ্রি বই</h1>
    <p>বিষয়ভিত্তিক প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যার মেধা সিরিজের বই — প্রতিটি প্রশ্নে কোন পরীক্ষায়, কোন সালে এসেছে তা উল্লেখ আছে। সব বই সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।</p>
    <h2>বইসমূহ</h2>
    <ul>
${booksHtml}
    </ul>
    <p><a href="${escapeAttr(pageUrl)}">মেধা সিরিজ</a></p>`;
}

function buildMedhaBookBody({ book, pageUrl }) {
  return `    <h1>${escapeHtml(book.titleBn)} — ফ্রি PDF ডাউনলোড | মেধা সিরিজ</h1>
    <p><img src="${SITE_URL}/images/medha/medha-${book.slug}-cover.svg" alt="${escapeAttr(book.titleBn)} বইয়ের কাভার" width="600" height="849"></p>
    <p>${escapeHtml(book.descriptionBn)}</p>
    <p>${toBnDigits(book.pages)} পৃষ্ঠা · ${toBnDigits(book.questions.toLocaleString('en-US'))}টি প্রশ্ন · PDF। বিষয়ভিত্তিক সাজানো প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যা; প্রতিটি প্রশ্নে পরীক্ষা ও সাল উল্লেখ আছে। বিসিএস, এনটিআরসিএ, প্রাইমারিসহ সরকারি নিয়োগ পরীক্ষার জন্য। সম্পূর্ণ বিনামূল্যে।</p>
    <p><a href="https://drive.google.com/uc?export=download&id=${book.driveId}">ফ্রি ডাউনলোড করুন</a></p>
    <p><a href="${SITE_URL}/medha">মেধা সিরিজের সব বই দেখুন</a></p>
    <p><a href="${escapeAttr(pageUrl)}">${escapeHtml(book.titleBn)}</a></p>`;
}

function buildRamadanBody({ district, rows, pageUrl }) {
  const rowsHtml = rows
    .map((r) => `      <tr><td>${escapeHtml(String(r.rozaNo))}</td><td>${escapeHtml(r.dateLabelBn)}</td><td>${escapeHtml(formatTimeBn(r.sehriEnd))}</td><td>${escapeHtml(formatTimeBn(r.iftar))}</td><td>${escapeHtml(formatFastDurationBn(r.fastMinutes))}</td></tr>`)
    .join('\n');
  const faqsHtml = RAMADAN_FAQS.map(
    (f) => `      <h2>${escapeHtml(f.q)}</h2>\n      <p>${escapeHtml(f.a)}</p>`,
  ).join('\n');
  return `    <h1>রমজান ক্যালেন্ডার ২০২৭ — ${escapeHtml(district.nameBn)} | সেহরি ও ইফতারের সময়সূচি</h1>
    <p>১ রমজান (সম্ভাব্য) মঙ্গলবার ৯ ফেব্রুয়ারি ২০২৭ — ৩০ রমজান (সম্ভাব্য) বুধবার ১০ মার্চ ২০২৭। প্রথম তারাবিহ সোমবার ৮ ফেব্রুয়ারি সন্ধ্যায়। চূড়ান্ত ঘোষণা দেবে জাতীয় চাঁদ দেখা কমিটি ও ইসলামিক ফাউন্ডেশন — চাঁদ দেখা সাপেক্ষে প্রতিটি রোজা এক দিন এদিক-সেদিক হতে পারে। রমজান ২৯ দিন হলে শেষ রোজা ৯ মার্চ, ঈদুল ফিতর ১০ মার্চ; ৩০ দিন হলে শেষ রোজা ১০ মার্চ, ঈদ ১১ মার্চ।</p>
    <table>
      <tr><th>রোজা</th><th>তারিখ</th><th>সেহরির শেষ সময়</th><th>ইফতারের সময়</th><th>রোজার সময়কাল</th></tr>
${rowsHtml}
    </table>
    <p>হিসাবের পদ্ধতি: ফজর ও এশা ১৮ ডিগ্রি (কারাচি পদ্ধতি), আসর হানাফী মাযহাব, সময় অঞ্চল এশিয়া/ঢাকা। সেহরির শেষ সময় = ফজর শুরু; ইফতার = মাগরিব (সূর্যাস্ত)। ইসলামিক ফাউন্ডেশনের প্রকাশিত সময়সূচিতে সামান্য সতর্কতামূলক ব্যবধান রাখা হয় — চূড়ান্ত হিসাবে নিজ এলাকার মসজিদ বা ইসলামিক ফাউন্ডেশনের সময়সূচি অনুসরণ করুন। এই ক্যালেন্ডার ইসলামিক ফাউন্ডেশনের অফিসিয়াল চার্ট নয়।</p>
    <p><a href="${SITE_URL}/namaz-somoy">আজকের নামাজের সময় দেখুন</a></p>
${faqsHtml}
    <p><a href="${escapeAttr(pageUrl)}">রমজান ক্যালেন্ডার ২০২৭ ${escapeHtml(district.nameBn)}</a></p>`;
}

/**
 * Visible homepage content for the / crawler page, so the prerendered
 * markup is backed by the same heading, intro and links a visitor sees.
 * The H1 and intro paragraph are the hero's own Bengali text
 * (src/components/HeroSection.tsx — the h1 is a real <h1> in the DOM,
 * shown in Bengali by default); the sections link only to real pages,
 * verified against the live sitemap.
 */
function buildHomeBody() {
  const { entry } = getTodayHadiths();
  const todayHadithsHtml = entry.hadiths
    .map(
      (h) => `    <p>${h.arabic ? `${escapeHtml(h.arabic)}` : ''}</p>
    <p>${escapeHtml(h.bengali)}</p>
    <p>${escapeHtml(formatHadithSource(h))}</p>`,
    )
    .join('\n');
  return `    <h1>ইসলামিক ব্যাংকিং ও ডিপ্লোমা (DIB) পরীক্ষার প্রামাণ্য পাঠাগার</h1>
    <p>ইনস্টিটিউট অব ব্যাংকার্স, বাংলাদেশ (IBB) ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (পার্ট-১ ও পার্ট-২)-এর বিগত বছরের প্রশ্ন, সমাধানকৃত মডেল উত্তর, আন্তর্জাতিক এএওআইএফআই মানদণ্ড এবং ব্যাংকিং গবেষণাপত্র।</p>
    <h2>আজকের হাদীস</h2>
    <p><a href="${SITE_URL}/ajker-hadis">আজকের হাদীস — ${escapeHtml(entry.date)}</a></p>
${todayHadithsHtml}
    <p><a href="${SITE_URL}/bisoy-ayat-hadis">বিষয়ভিত্তিক আয়াত ও হাদীস</a></p>
    <h2>ডিআইবি পার্ট ১ ও পার্ট ২</h2>
    <p><a href="${SITE_URL}/diploma/banking-diploma-guide-dib-part-1-part-2">ব্যাংকিং ডিপ্লোমা গাইড: DIB Part 1 ও Part 2 — বিষয়, পরীক্ষা পদ্ধতি ও প্রস্তুতি</a></p>
    <p><a href="${SITE_URL}/diploma">ডিআইবি পার্ট ১ ও পার্ট ২-এর সব আর্টিকেল</a></p>
    <h2>পিডিএফ পাঠাগার ও বিগত বছরের প্রশ্ন</h2>
    <p><a href="${SITE_URL}/pdf-library">পিডিএফ পাঠাগার</a> — <a href="${SITE_URL}/previous-questions">বিগত বছরের প্রশ্ন</a></p>
    <h2>আর্টিকেল ও লেখা পাঠান</h2>
    <p><a href="${SITE_URL}/articles">আর্টিকেল ও কলাম</a> — <a href="${SITE_URL}/submit-article">লেখা পাঠান</a></p>
    <h2>দোয়ার ভান্ডার</h2>
    <p><a href="${SITE_URL}/dua">দোয়ার ভান্ডার — আরবি, উচ্চারণ ও অর্থসহ ${toBnDigits(duas.length)}টি দোয়া</a></p>
${duas.slice(0, 5).map((d) => `    <p><a href="${SITE_URL}/dua/${d.slug}">${escapeHtml(d.titleBn)}</a></p>`).join('\n')}
    <h2>আজকের নামাজের সময় ও রমজান ক্যালেন্ডার</h2>
    <p><a href="${SITE_URL}/namaz-somoy">আজকের নামাজের সময়</a> — <a href="${SITE_URL}/namaz-somoy/dhaka">ঢাকার নামাজের সময়</a> — <a href="${SITE_URL}/namaz-somoy/chattogram">চট্টগ্রামের নামাজের সময়</a> — <a href="${SITE_URL}/namaz-somoy/sylhet">সিলেটের নামাজের সময়</a> — <a href="${SITE_URL}/ramadan-calendar-2027">রমজান ক্যালেন্ডার ২০২৭ ও সেহরি-ইফতারের সময়</a></p>
    <h2>যাকাত ও ফিতরা ক্যালকুলেটর</h2>
    <p><a href="${SITE_URL}/zakat-calculator">যাকাত ক্যালকুলেটর — আজকের নিসাব ও ফিতরার হিসাব</a></p>
    <h2>ইসলামিক নাম</h2>
    <p><a href="${SITE_URL}/islamic-names">ছেলে ও মেয়েদের ইসলামিক নাম অর্থসহ</a> — <a href="${SITE_URL}/islamic-names/chele">ছেলেদের ইসলামিক নাম</a> — <a href="${SITE_URL}/islamic-names/meye">মেয়েদের ইসলামিক নাম</a></p>
    <h2>মেধা সিরিজ — ফ্রি বই</h2>
    <p><a href="${SITE_URL}/medha">মেধা সিরিজের সব ফ্রি বই</a></p>
${medhaBooks.map((b) => `    <p><a href="${SITE_URL}/medha/${b.slug}">${escapeHtml(b.titleBn)}</a></p>`).join('\n')}
    <h2>পরীক্ষা কেন্দ্র ও নিয়োগ বিজ্ঞপ্তি</h2>
    <p><a href="${SITE_URL}/exam">অনলাইন পরীক্ষা কেন্দ্র — MCQ মক টেস্ট</a> — <a href="${SITE_URL}/job-circulars">চলমান সরকারি ও শিক্ষা খাতের নিয়োগ বিজ্ঞপ্তি</a></p>
    <h2>হজ্জ ও ওমরাহ গাইড</h2>
    <p><a href="${SITE_URL}/hajj-umrah">হজ্জ ও ওমরাহর ধাপে ধাপে গাইড</a></p>
    <h2>আরও দেখুন</h2>
${relatedLinks.homeLinks
  .map(
    (link) =>
      `    <p><a href="${SITE_URL}${link.url}">${escapeHtml(link.labelBn)}</a></p>`,
  )
  .join('\n')}`;
}


// P0 SEO fix (13 Dec 2026 audit): hub/static pages previously prerendered
// only title+self-link (10-18 words, 1 link) — Google treated them thin.
// Each hub now carries intro text + real article/hub links, mirroring SPA.
const HUB_INTROS = {
  diploma: ['ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB) পার্ট-১ ও পার্ট-২-এর সব আর্টিকেল, মডেল উত্তর, টপিকভিত্তিক গাইড ও স্টাডি নোট এখানে এক জায়গায় সাজানো আছে। ইনস্টিটিউট অব ব্যাংকার্স, বাংলাদেশ (IBB) পরিচালিত এই পরীক্ষায় ইসলামী অর্থনীতি, ইসলামী ব্যাংকিংয়ের মূলনীতি, বিনিয়োগ পদ্ধতি, শরীয়াহ আইন ও ব্যাংকিং পরিচালনা নিয়ে প্রশ্ন আসে।', 'প্রতিটি কোডের (১০১–১০৬ ও ২০১–২০৬) জন্য বিগত সালের প্রশ্ন, রিপিট প্রশ্নের মডেল উত্তর এবং সম্পূর্ণ টপিকভিত্তিক গাইড আলাদা হাব পেজে পাবেন। নিচের তালিকা থেকে সরাসরি যেকোনো লেখা পড়ুন, পিডিএফ পাঠাগার থেকে বই ডাউনলোড করুন এবং বিগত বছরের প্রশ্ন দেখে পরীক্ষার ধরন বুঝুন।'],
  articles: ['ইসলামী ব্যাংকিং, ইসলামী অর্থনীতি, ফিকহ ও দৈনন্দিন ইসলামী জীবন নিয়ে যাচাই করা তথ্যসহ প্রবন্ধ ও কলামের সংকলন। প্রতিটি লেখায় কুরআন-হাদীসের দলিল, বাংলাদেশ ব্যাংকের সার্কুলার বা নির্ভরযোগ্য বইয়ের রেফারেন্স দেওয়ার চেষ্টা করা হয়েছে, যাতে পাঠক নিজে যাচাই করতে পারেন।', 'নতুন লেখা নিয়মিত যোগ হয়। আপনি নিজেও লেখা পাঠান পেজ থেকে প্রবন্ধ জমা দিতে পারেন — সম্পাদকীয় যাচাইয়ের পর তা এখানে প্রকাশিত হয়।'],
  'pdf-library': ['ডিআইবি পরীক্ষার সব পিডিএফ বই, মডেল উত্তর ও স্টাডি নোটের উন্মুক্ত পাঠাগার — সব বিনামূল্যে ডাউনলোডযোগ্য। কোড ১০১ থেকে ১০৬ পর্যন্ত টপিকভিত্তিক গাইড, বিগত বছরের প্রশ্নের সমাধান এবং রিপিট প্রশ্নের উত্তর এখানে পাবেন।', 'প্রতিটি বই পরীক্ষার সিলেবাস অনুযায়ী সাজানো, প্রশ্নের পাশে উত্তর ও ব্যাখ্যাসহ। নিচের তালিকার প্রতিটি আইটেমে ক্লিক করলে বিস্তারিত পেজ থেকে পিডিএফ ডাউনলোড করা যাবে।'],
  'previous-questions': ['ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB) পরীক্ষার বিগত বছরের প্রশ্নপত্র সেশন অনুযায়ী সাজানো আছে, মডেল উত্তরসহ। বিগত প্রশ্ন বিশ্লেষণ করলে কোন টপিক বারবার আসে, প্রশ্নের ধরন কেমন হয় এবং কত নম্বরের উত্তরে কতটা লিখতে হয় — তা স্পষ্ট বোঝা যায়।', 'কোডভিত্তিক হাব পেজে (১০১–১০৬) প্রতিটি সাবজেক্টের প্রশ্নব্যাংক, রিপিট প্রশ্নের উত্তর ও গাইড আলাদা করে দেওয়া আছে। নিচে প্রশ্ন ও মডেল উত্তর সংক্রান্ত সব লেখার তালিকা।'],
  banking: ['ইসলামী ব্যাংকিংয়ের মূলনীতি, পণ্য ও সেবা, মুনাফা-ভিত্তিক অর্থায়ন পদ্ধতি (মুদারাবা, মুশারাকা, মুরাবাহা, ইজারা) এবং বিএফআইইউ ও বাংলাদেশ ব্যাংকের সার্কুলার নিয়ে লেখার সংকলন। সুদভিত্তিক প্রচলিত ব্যাংকিংয়ের সঙ্গে ইসলামী ব্যাংকিংয়ের মৌলিক পার্থক্য এখানে দলিলসহ ব্যাখ্যা করা হয়েছে।', 'ব্যাংকার ও ডিআইবি পরীক্ষার্থী — দুজনের জন্যই এই লেখাগুলো কাজে লাগবে।'],
  'islamic-studies': ['কুরআন, হাদীস ও ইসলামী জ্ঞানের বিভিন্ন বিষয়ে আর্টিকেল, নোট ও অধ্যয়ন উপকরণ। বিষয়ভিত্তিক আয়াত-হাদীস সংকলন, প্রতিদিনের দোয়া এবং ইসলামী জীবনযাপনের নির্দেশনা এখান থেকে পাবেন।', 'প্রতিটি লেখায় আরবি মূল পাঠ, বাংলা অনুবাদ ও উৎস উল্লেখ করা হয়েছে।'],
  'quran-hadith': ['কুরআন ও হাদীসের আয়াত ও বাণীর বিষয়ভিত্তিক সংকলন — অনুবাদ ও ব্যাখ্যাসহ। ঈমান, তাওহিদ, সালাত, যাকাত, সাওমসহ শত শত বিষয়ে আয়াত-হাদীস সাজানো আছে বিষয়ভিত্তিক পেজে।', 'প্রতিদিনের হাদীস পেজে আজকের চারটি হাদীস আরবি, বাংলা অর্থ ও সহিহ উৎসসহ পড়তে পারবেন।'],
  'fiqh-fatwa': ['ইসলামী ব্যাংকিং ও দৈনন্দিন জীবনের ফিকহি মাসয়ালা ও ফতোয়া — কুরআন-হাদীসের দলিলসহ। যাকাতের নিসাব, সুদ ও মুনাফার পার্থক্য, হালাল বিনিয়োগসহ আধুনিক আর্থিক প্রশ্নের শরীয়াহ বিশ্লেষণ এখানে পাবেন।', 'মতভেদ থাকলে তা সৎভাবে উল্লেখ করা হয়েছে; কোনো দলিল বানানো হয় না।'],
  'mock-test': ['ডিআইবি ও শিক্ষক নিবন্ধন পরীক্ষার প্রস্তুতি যাচাই করুন অনলাইন মক টেস্ট দিয়ে — প্রশ্ন, উত্তর ও ব্যাখ্যাসহ। পরীক্ষা কেন্দ্রে সময় ধরে MCQ পরীক্ষা দিয়ে নিজের অবস্থান মেধাতালিকায় দেখতে পারবেন, অ্যাকাউন্ট ছাড়াই।', 'নিয়মিত মক টেস্ট দিলে দুর্বল টপিক চিহ্নিত করা ও পরীক্ষার হলে সময় ব্যবস্থাপনা — দুটোই সহজ হয়।'],
};
const isJobArt = (a) => a.categoryBn === 'নিয়োগ বিজ্ঞপ্তি' || a.category === 'Job Circulars';
function articleListHtml(arts, limit = 80) {
  return arts.slice(0, limit).map((a) => `    <p><a href="${SITE_URL}/diploma/${a.slug}">${escapeHtml(a.titleBn || a.title || a.slug)}</a>${a.summaryBn || a.summary ? ` — ${escapeHtml(String(a.summaryBn || a.summary).slice(0, 160))}` : ''}</p>`).join('\n');
}
function buildHubBody(page, articles) {
  const meta = STATIC_PAGES[page];
  const sorted = [...articles].sort((a, b) => String(b.publishedAt || b.publishedDate || '').localeCompare(String(a.publishedAt || a.publishedDate || '')));
  const nonJob = sorted.filter((a) => !isJobArt(a));
  const kw = (a, words) => words.some((w) => `${a.slug} ${a.titleBn || ''} ${a.categoryBn || ''} ${a.category || ''} ${a.menuCategory || ''} ${(a.tags || []).join(' ')}`.toLowerCase().includes(w));
  let list = nonJob;
  if (page === 'pdf-library') list = nonJob.filter((a) => a.pdfUrl || a.pdf);
  if (page === 'previous-questions') list = nonJob.filter((a) => kw(a, ['question','proshno','repeated','model-answer','প্রশ্ন']));
  if (page === 'banking') list = nonJob.filter((a) => kw(a, ['banking','bfiu','ব্যাংকিং','mudaraba','musharaka','murabaha','ijarah','sukuk']));
  if (page === 'islamic-studies') list = nonJob.filter((a) => kw(a, ['islamic','ইসলাম','quran','hadith','কুরআন','হাদীস']));
  if (page === 'quran-hadith') list = nonJob.filter((a) => kw(a, ['quran','hadith','কুরআন','হাদীস','ayat']));
  if (page === 'fiqh-fatwa') list = nonJob.filter((a) => kw(a, ['fiqh','fatwa','ফিকহ','ফতোয়া','zakat','যাকাত','riba','সুদ']));
  if (page === 'mock-test') list = [];
  else if (list.length < 3) list = nonJob.slice(0, 20);
  const subjectLinks = ['101','102','103','104','105','106'].map((c) => `<a href="${SITE_URL}/subject/${c}">কোড ${toBnDigits(c)}</a>`).join(' — ');
  return `    <h1>${escapeHtml(meta.title.split(' | ')[0])}</h1>
${(HUB_INTROS[page] || [meta.description]).map((t) => `    <p>${escapeHtml(t)}</p>`).join('\n')}
    <h2>ডিআইবি কোডভিত্তিক হাব</h2>
    <p>${subjectLinks}</p>
    <h2>${page === 'mock-test' ? 'পরীক্ষা দিন' : 'সব লেখা'}</h2>
${page === 'mock-test' ? examMeta.map((e) => `    <p><a href="${SITE_URL}/exam/${e.slug}">${escapeHtml(e.titleBn)}</a> — ${toBnDigits(e.questionCount)}টি প্রশ্ন</p>`).join('\n') + `\n    <p><a href="${SITE_URL}/exam">সব অনলাইন পরীক্ষা দেখুন</a></p>` : articleListHtml(list)}
    <h2>আরও বিভাগ</h2>
    <p><a href="${SITE_URL}/diploma">ডিআইবি সব আর্টিকেল</a> — <a href="${SITE_URL}/pdf-library">পিডিএফ পাঠাগার</a> — <a href="${SITE_URL}/previous-questions">বিগত বছরের প্রশ্ন</a> — <a href="${SITE_URL}/dua">দোয়ার ভান্ডার</a> — <a href="${SITE_URL}/namaz-somoy">আজকের নামাজের সময়</a> — <a href="${SITE_URL}/zakat-calculator">যাকাত ক্যালকুলেটর</a> — <a href="${SITE_URL}/medha">মেধা সিরিজ</a> — <a href="${SITE_URL}/exam">পরীক্ষা কেন্দ্র</a> — <a href="${SITE_URL}/job-circulars">নিয়োগ বিজ্ঞপ্তি</a></p>`;
}
function buildJobCircularsBody(articles) {
  const jobs = articles.filter(isJobArt).sort((a, b) => String(b.publishedAt || b.publishedDate || '').localeCompare(String(a.publishedAt || a.publishedDate || '')));
  return `    <h1>চলমান নিয়োগ বিজ্ঞপ্তি ২০২৬</h1>
    <p>সরকারি চাকরি ও শিক্ষা খাতের চলমান নিয়োগ বিজ্ঞপ্তি — পদ, পদসংখ্যা, আবেদনের শেষ তারিখ ও অফিসিয়াল আবেদনের লিংকসহ এক নজরে। এনটিআরসিএ শিক্ষক নিবন্ধন, প্রাথমিক শিক্ষক নিয়োগ, মন্ত্রণালয় ও অধিদপ্তরের বিজ্ঞপ্তি এখানে নিয়মিত হালনাগাদ করা হয়। প্রতিটি বিজ্ঞপ্তির বিস্তারিত পেজে যোগ্যতা, বয়সসীমা, আবেদন পদ্ধতি ও শেষ তারিখ স্পষ্ট করে দেওয়া আছে, যাতে আবেদনের আগে সব শর্ত যাচাই করতে পারেন।</p>
    <p>বর্তমানে এই পেজে ${toBnDigits(jobs.length)}টি নিয়োগ বিজ্ঞপ্তি তালিকাভুক্ত আছে। আবেদনের শেষ তারিখ পেরিয়ে গেলে বিজ্ঞপ্তিটি আর চলমান থাকে না — তাই পছন্দের বিজ্ঞপ্তিতে দ্রুত আবেদন করুন এবং অফিসিয়াল ওয়েবসাইটে তথ্য মিলিয়ে নিন।</p>
    <h2>সব নিয়োগ বিজ্ঞপ্তি</h2>
${jobs.length ? articleListHtml(jobs, 100) : '    <p>এই মুহূর্তে কোনো চলমান নিয়োগ বিজ্ঞপ্তি নেই। নতুন বিজ্ঞপ্তি প্রকাশিত হলেই এখানে দেখতে পাবেন।</p>'}
    <h2>চাকরি প্রস্তুতির বই ও পরীক্ষা</h2>
    <p><a href="${SITE_URL}/medha">মেধা সিরিজ — বিষয়ভিত্তিক প্রশ্নোত্তর বই</a> — <a href="${SITE_URL}/exam">অনলাইন MCQ পরীক্ষা কেন্দ্র</a> — <a href="${SITE_URL}/articles">আর্টিকেল ও কলাম</a></p>`;
}
async function fetchGoldPrice() {
  try {
    const r = await fetch(`${SITE_URL}/api/gold-price`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const d = await r.json();
    return d && d.ok ? d : null;
  } catch { return null; }
}
function buildZakatBody(price) {
  const bn = (n) => toBnDigits(Math.round(n).toLocaleString('en-IN'));
  let live = '';
  if (price && price.silver && price.gold) {
    const silverNisab = 52.5 * price.silver.k22.perBhori;
    const goldNisab = 7.5 * price.gold.k22.perBhori;
    live = `    <h2>আজকের নিসাব</h2>
    <p>আজকের বাজুস দর অনুযায়ী রৌপ্যের নিসাব (৫২.৫ ভরি ২২ ক্যারেট রৌপ্য, প্রতি ভরি ৳${bn(price.silver.k22.perBhori)}) = <strong>৳${bn(silverNisab)}</strong>। অর্থাৎ নগদ, সোনা-রূপা ও ব্যবসায়িক সম্পদ মিলিয়ে এই পরিমাণ বা তার বেশি সম্পদ এক বছর ধরে থাকলে যাকাত ফরজ হবে। রেফারেন্স হিসেবে স্বর্ণের নিসাব (৭.৫ ভরি ২২ ক্যারেট, প্রতি ভরি ৳${bn(price.gold.k22.perBhori)}) = ৳${bn(goldNisab)} — শুধু স্বর্ণ থাকলে এই মানদণ্ড প্রযোজ্য। দরের তারিখ: ${escapeHtml(price.priceDate || '')}।</p>`;
  }
  return `    <h1>যাকাত ক্যালকুলেটর — নিসাব ও ফিতরার হিসাব</h1>
    <p>বাংলাদেশে যাকাতের নিসাব রৌপ্যের নিসাব অনুযায়ী নির্ধারণ করা হয় — ৫২.৫ ভরি (৬১২.৩৬ গ্রাম) রৌপ্যের বাজারমূল্যের সমপরিমাণ সম্পদ। নিসাব পরিমাণ সম্পদ পূর্ণ এক চন্দ্র বছর (হাওল) নিজের মালিকানায় থাকলে মোট যাকাতযোগ্য সম্পদের ২.৫ শতাংশ (চল্লিশ ভাগের এক ভাগ) যাকাত দিতে হয়। নগদ টাকা, ব্যাংক জমা, সোনা-রূপা, ব্যবসায়িক পণ্য ও পাওনা টাকা যাকাতযোগ্য; নিজের বসবাসের বাড়ি, ব্যবহৃত গাড়ি ও ব্যক্তিগত জিনিসে যাকাত নেই। ঋণ থাকলে তা বাদ দিয়ে হিসাব করতে হয়।</p>
${live}
    <h2>যাকাতের হার ২.৫%</h2>
    <p>হিসাব সহজ: মোট যাকাতযোগ্য সম্পদ থেকে ঋণ বাদ দিয়ে বাকি অঙ্ককে ৪০ দিয়ে ভাগ করলেই যাকাতের পরিমাণ পাওয়া যায়। উপরের ক্যালকুলেটরে নগদ, স্বর্ণ, রৌপ্য ও ব্যবসায়িক সম্পদের পরিমাণ লিখলেই আজকের নিসাবের সঙ্গে মিলিয়ে আনুমানিক যাকাত বের হয়ে আসবে। শুধু স্বর্ণ থাকলে ৭.৫ ভরি (৮৭.৪৮ গ্রাম) এবং শুধু রূপা থাকলে ৫২.৫ ভরি হলেই যাকাত ফরজ হয়।</p>
    <h2>ফিতরা ২০২৬</h2>
    <p>ইসলামিক ফাউন্ডেশন বাংলাদেশের ঘোষিত হার (২৫ ফেব্রুয়ারি ২০২৬) অনুযায়ী জনপ্রতি ফিতরা: আটা ৳১১০, যব ৳৫৯৫, খেজুর ৳২,৪৭৫, কিসমিস ৳২,৬৪০, পনির ৳২,৮০৫। ফিতরা রমজান শেষে ঈদুল ফিতরের নামাজের আগে পরিবারের প্রত্যেক সদস্যের পক্ষ থেকে দিতে হয়, শিশুসহ। ২০২৭ সালের ফিতরার হার এখনো ঘোষিত হয়নি — ঘোষণা এলেই এই পেজ হালনাগাদ করা হবে।</p>
    <h2>আরও পড়ুন</h2>
    <p><a href="${SITE_URL}/diploma/zakat-nisab">যাকাতের নিসাব কত টাকা — বিস্তারিত</a> — <a href="${SITE_URL}/bisoy-ayat-hadis/zakat">যাকাত বিষয়ে আয়াত ও হাদীস</a> — <a href="${SITE_URL}/dua">দোয়ার ভান্ডার</a> — <a href="${SITE_URL}/ramadan-calendar-2027">রমজান ক্যালেন্ডার ২০২৭</a></p>`;
}

/**
 * GEO fix (5 Dec 2026, audit fix #1): the article body in the crawler
 * prerender. Until now a non-JS crawler saw only the article title
 * (about 18 words) plus "আরও পড়ুন" links — the body below was links
 * only, so AI engines literally could not quote the articles. The
 * prerender now carries the first ~600 words of the article body with
 * its H2/H3 headings, plus a visible published/updated line.
 *
 * What the stored body actually is: `contentMarkdownBn` is HTML for
 * 46 of 54 live articles (the admin publish flow converts Markdown to
 * HTML at save time), plain text for 3, empty for 5 — and Markdown for
 * none (checked live 5 Dec 2026). So the converter handles HTML first
 * (sanitized, see below) and Markdown as the legacy fallback, mirroring
 * the SPA's own src/utils/richText.ts (isHtmlContent /
 * markdownToHtml / sanitizeHtmlForRender) — but this file is plain JS
 * for the serverless runtime, so the logic is duplicated here in a
 * stricter form rather than imported.
 *
 * Safety: nothing from the database is ever injected raw. HTML bodies
 * pass through sanitizePrerenderHtml (strict tag whitelist, all
 * attributes stripped except a safe href on <a>, script/iframe/style
 * blocks dropped whole, event handlers and javascript: links
 * neutralised). Markdown bodies are escaped before any markup is
 * applied. The word cap keeps the prerender small and fast.
 */
const PRERENDER_MAX_WORDS = 600;

// Tags allowed in a stored article body when it is echoed into the
// prerender. Anything else is stripped (its text is kept). <img> is
// excluded on purpose — the og:image meta already carries the cover.
const PRERENDER_ALLOWED_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'a',
  'blockquote',
  'br',
  'hr',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'pre',
  'code',
]);
const PRERENDER_VOID_TAGS = new Set(['br', 'hr']);

// Same detection as src/utils/richText.ts isHtmlContent.
function isHtmlContentPrerender(content) {
  if (!content) return false;
  return /<\/?(p|h1|h2|h3|h4|ul|ol|li|strong|em|u|a|blockquote|hr|br|div|span)\b[^>]*>/i.test(
    content.trim(),
  );
}

// Escape text, but leave already-valid HTML entities (&nbsp; &amp; …)
// intact instead of double-escaping them into &amp;nbsp;.
function escapeTextPrerender(str) {
  return str
    .replace(/&(?!(?:[a-zA-Z]+|#[0-9]+|#x[0-9a-fA-F]+);)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Inline Markdown on already-escaped text: **bold**, *italic*, `code`,
// [label](https://url). Mirrors richText.ts convertInlineMarkdown.
function convertInlineMarkdownPrerender(text) {
  let out = escapeTextPrerender(text);
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_m, label, url) => `<a href="${url}">${label}</a>`,
  );
  out = out.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, '<em>$1</em>');
  out = out.replace(/`([^`]+?)`/g, '<code>$1</code>');
  return out;
}

// Minimal Markdown → HTML for legacy plain-text bodies. Mirrors the
// block rules of richText.ts markdownToHtml (## → h2, ### → h3,
// blockquote, hr, bullet/ordered lists incl. Bengali digits, pipe
// tables, paragraphs). A leading "# " is rendered as h2, never a
// second h1 — the article title is already the page's h1.
function markdownToHtmlPrerender(content) {
  if (!content || !content.trim()) return '';
  const blocks = content.split(/\n\s*\n/);
  const htmlParts = [];
  for (const rawBlock of blocks) {
    const block = rawBlock.trim();
    if (!block) continue;
    if (block.startsWith('# ')) {
      htmlParts.push(`<h2>${convertInlineMarkdownPrerender(block.slice(2).trim())}</h2>`);
      continue;
    }
    if (block.startsWith('## ')) {
      htmlParts.push(`<h2>${convertInlineMarkdownPrerender(block.slice(3).trim())}</h2>`);
      continue;
    }
    if (block.startsWith('### ')) {
      htmlParts.push(`<h3>${convertInlineMarkdownPrerender(block.slice(4).trim())}</h3>`);
      continue;
    }
    if (block.startsWith('> ')) {
      const quoteLines = block
        .split('\n')
        .map((line) => convertInlineMarkdownPrerender(line.replace(/^>\s?/, '')))
        .join('<br />');
      htmlParts.push(`<blockquote><p>${quoteLines}</p></blockquote>`);
      continue;
    }
    if (/^---+$/.test(block)) {
      htmlParts.push('<hr />');
      continue;
    }
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const isBulletList =
      lines.length > 0 && lines.every((l) => l.startsWith('- ') || l.startsWith('* '));
    if (isBulletList) {
      const items = lines
        .map((l) => `<li>${convertInlineMarkdownPrerender(l.slice(2).trim())}</li>`)
        .join('');
      htmlParts.push(`<ul>${items}</ul>`);
      continue;
    }
    const isOrderedList =
      lines.length > 0 && lines.every((l) => /^(\d+|[০-৯]+)\.\s+/.test(l));
    if (isOrderedList) {
      const items = lines
        .map((l) =>
          `<li>${convertInlineMarkdownPrerender(l.replace(/^(\d+|[০-৯]+)\.\s+/, '').trim())}</li>`,
        )
        .join('');
      htmlParts.push(`<ol>${items}</ol>`);
      continue;
    }
    // Pipe table: first row is the header when the second row is a
    // separator (|---|---|). Same green-header tables the publish-fix
    // SQL writes, without inline styles (the prerender has no CSS).
    if (lines.length > 1 && lines.every((l) => /^\|.*\|$/.test(l))) {
      const parseRow = (line) =>
        line
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((cell) => convertInlineMarkdownPrerender(cell.trim()));
      const separator = /^\|[\s:|-]+\|$/.test(lines[1]);
      const headerCells = parseRow(lines[0]);
      const bodyRows = lines.slice(separator ? 2 : 1).map(parseRow);
      const thead = `<thead><tr>${headerCells.map((c) => `<th>${c}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      htmlParts.push(`<table>${thead}${tbody}</table>`);
      continue;
    }
    const paragraphHtml = lines.map((l) => convertInlineMarkdownPrerender(l)).join('<br />');
    htmlParts.push(`<p>${paragraphHtml}</p>`);
  }
  return htmlParts.join('\n');
}

// Sanitize a stored HTML body for the prerender: drop script/iframe/
// style blocks whole, drop comments, keep only whitelisted tags with
// no attributes (except a safe href on <a>), and escape every text
// run. Unknown tags are unwrapped — their text survives, the tag does
// not. Mirrors richText.ts sanitizeHtmlForRender, stricter: the SPA
// keeps style attributes and div/span wrappers; the prerender does not.
function sanitizePrerenderHtml(html) {
  if (!html) return '';
  let clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  const out = [];
  const tokenRe = /(<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s[^>]*)?\/?>|[^<]+)/g;
  let m;
  while ((m = tokenRe.exec(clean)) !== null) {
    const token = m[0];
    if (token[0] !== '<') {
      out.push(escapeTextPrerender(token));
      continue;
    }
    const tagMatch = token.match(/^<\/?([a-zA-Z][a-zA-Z0-9]*)/);
    if (!tagMatch) continue;
    const name = tagMatch[1].toLowerCase();
    if (!PRERENDER_ALLOWED_TAGS.has(name)) continue;
    const isClosing = token[1] === '/';
    if (isClosing) {
      if (!PRERENDER_VOID_TAGS.has(name)) out.push(`</${name}>`);
      continue;
    }
    if (PRERENDER_VOID_TAGS.has(name)) {
      out.push(`<${name} />`);
      continue;
    }
    if (name === 'a') {
      const hrefMatch = token.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = hrefMatch ? hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || '' : '';
      if (/^(\/|https?:\/\/)/i.test(href.trim())) {
        out.push(`<a href="${escapeTextPrerender(href.trim())}">`);
      } else {
        out.push('<a>');
      }
      continue;
    }
    out.push(`<${name}>`);
  }
  return out.join('');
}

// Count visible words in HTML (tags and entities excluded).
function countPrerenderWords(html) {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-zA-Z#][a-zA-Z0-9]*;/g, ' ');
  return text.split(/\s+/).filter(Boolean).length;
}

// Cut sanitized HTML to a word budget at a word boundary, closing any
// open tags so the fragment stays well-formed. Blocks after the cut
// are dropped whole — a table is never left half-open.
function truncatePrerenderHtml(html, maxWords) {
  if (!html || countPrerenderWords(html) <= maxWords) return html;
  const out = [];
  const openStack = [];
  let remaining = maxWords;
  const tokenRe = /(<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s[^>]*)?\/?>|[^<]+)/g;
  let m;
  while (remaining > 0 && (m = tokenRe.exec(html)) !== null) {
    const token = m[0];
    if (token[0] !== '<') {
      const chunks = token.match(/\s*\S+/g) || [];
      if (chunks.length <= remaining) {
        out.push(token);
        remaining -= chunks.length;
      } else {
        out.push(chunks.slice(0, remaining).join(''));
        remaining = 0;
      }
      continue;
    }
    const tagMatch = token.match(/^<\/?([a-zA-Z][a-zA-Z0-9]*)/);
    if (!tagMatch) continue;
    const name = tagMatch[1].toLowerCase();
    if (token[1] === '/') {
      const idx = openStack.lastIndexOf(name);
      if (idx !== -1) {
        while (openStack.length > idx) out.push(`</${openStack.pop()}>`);
      }
      continue;
    }
    out.push(token);
    if (!PRERENDER_VOID_TAGS.has(name)) openStack.push(name);
  }
  while (openStack.length > 0) out.push(`</${openStack.pop()}>`);
  return out.join('');
}

// First ~600 words of the article body as safe prerender HTML, with
// its headings. Empty body → '' (the caller falls back to the old
// title + links body).
function prerenderArticleBodyHtml(body, maxWords = PRERENDER_MAX_WORDS) {
  if (!body || !String(body).trim()) return '';
  const html = isHtmlContentPrerender(body)
    ? sanitizePrerenderHtml(body)
    : markdownToHtmlPrerender(body);
  return truncatePrerenderHtml(html, maxWords);
}

// A stored date (ISO date or datetime) → its YYYY-MM-DD part for the
// visible date line. Anything else is shown as-is, never invented.
function formatPrerenderDate(value) {
  if (!value) return '';
  const s = String(value).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : s.slice(0, 10);
}

/**
 * Visible article body for a crawler page: the H1, a published/updated
 * line (visible dates, not just JSON-LD — audit G-DATES), the first
 * ~600 words of the article body with its headings, the self-link, and
 * the same "আরও পড়ুন" related-reading links a human visitor sees in
 * ArticleDetailView (from server-data/relatedLinks.js). Articles with no
 * entries keep the old self-link-only tail.
 */
function buildArticleBody({ title, pageUrl, slug, body, publishedDate, updatedAt }) {
  const links = (relatedLinks.articleLinks || {})[slug] || [];
  const parts = [`    <h1>${escapeHtml(title)}</h1>`];
  const published = formatPrerenderDate(publishedDate);
  const updated = formatPrerenderDate(updatedAt);
  if (published || updated) {
    const dateLine =
      published && updated && updated !== published
        ? `প্রকাশিত: ${published} • সর্বশেষ আপডেট: ${updated}`
        : `প্রকাশিত: ${published || updated}`;
    parts.push(`    <p>${escapeHtml(dateLine)}</p>`);
  }
  const bodyHtml = prerenderArticleBodyHtml(body);
  if (bodyHtml) parts.push(bodyHtml);
  parts.push(`    <p><a href="${pageUrl}">${escapeHtml(title)}</a></p>`);
  if (links.length > 0) {
    const linkLines = links
      .map(
        (link) =>
          `    <p><a href="${SITE_URL}${link.url}">${escapeHtml(link.labelBn)}</a></p>`,
      )
      .join('\n');
    parts.push('    <h2>আরও পড়ুন</h2>', linkLines);
  }
  return parts.join('\n');
}

// DIB exam pattern — the same for every paper (verified: Nov 2026 Code 106
// paper header and the published Banking Diploma Guide). Copied from
// src/components/SubjectHubPage.tsx so the crawler body shows the same
// table a visitor sees on the hub.
const EXAM_PATTERN_ROWS = [
  ['সময়', '৩ ঘণ্টা'],
  ['পূর্ণমান', '১০০'],
  ['পাস নম্বর', '৪৫'],
  ['বড় প্রশ্ন', '৮টির মধ্যে যেকোনো ৫টি'],
  ['শর্ট নোট', '৮টির মধ্যে যেকোনো ৫টি, প্রতিটি ৪ নম্বর'],
];

/**
 * Fetch the published articles from Supabase, shaped as the SPA's Article
 * objects (the `data` jsonb carries slug, tags, pdfUrl, titleBn, status,
 * publishedDate). Same listing rule as api/sitemap.js: a row is a draft
 * only when is_published is explicitly false, and the seed
 * 'article-publish' test article is never listed. Returns [] on any
 * failure, so the hub still serves with its static links.
 */
async function fetchPublishedArticles() {
  try {
    const qs = new URLSearchParams();
    qs.set('select', 'data,is_published');
    qs.set('limit', '1000');
    const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs.toString()}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];
    const rows = await response.json();
    if (!Array.isArray(rows)) return [];
    const articles = [];
    for (const row of rows) {
      const data = (row && row.data) || {};
      const slug = data.slug;
      if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue;
      if (slug === 'article-publish') continue;
      if (row.is_published === false) continue;
      articles.push({ ...data });
    }
    return articles;
  } catch {
    return [];
  }
}

/**
 * Build the WebPage + BreadcrumbList + FAQPage JSON-LD for a subject hub,
 * mirroring the client-side schema the SPA sets for the same hub
 * (src/components/SubjectHubPage.tsx via src/utils/seo.ts): the same
 * title, the same breadcrumb trail, and the same 5 FAQs from
 * src/data/subjectFaqs.ts (via server-data/subjectHubs.js).
 */
function buildSubjectHubJsonLd({ title, description, pageUrl, breadcrumbName, faqs }) {
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': pageUrl,
        name: title,
        description,
        url: pageUrl,
        inLanguage: ['bn', 'en'],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
    ],
  }).replace(/<\//g, '<\\/');
  return json;
}

/**
 * Visible body for a subject hub page, so Googlebot sees the same 5 boxes,
 * exam-pattern table and FAQs a human visitor sees in SubjectHubPage.
 * The box links are derived from the live articles with the same
 * slug/tag mapping helpers the SPA uses (server-data/subjectHubs.js, bundled
 * from src/data/subjects.ts) — subjects with no published content show
 * the same "শীঘ্রই আসছে" note instead of invented links. The static
 * links (PDF library, previous questions, /diploma, home) are always
 * present, so the hub is never a dead end even if the article fetch fails.
 */
function buildSubjectHubBody({ subject, code, pageUrl, articles, faqs }) {
  const questionBanks = subjectQuestionBankArticles(articles, code);
  const modelAnswers = subjectModelAnswerArticles(articles, code);
  const guides = subjectGuideArticles(articles, code);
  const diplomaGuide = articles.find((a) => a.slug === DIPLOMA_GUIDE_SLUG);
  // Same badges + contents line as the SPA hub cards (src/data/
  // bookDescriptors.ts): language + type from the slug, one-line contents
  // from the verified per-slug map (or the article's own summary) — so
  // Googlebot and AI crawlers see exactly which book is which, too.
  // The syllabus-box item shows no type chip (the box heading already
  // says what it is) — hideType drops the "· গাইড" part of the label.
  const articleLink = (art, hideType = false) => {
    const badges = getBookBadges(art.slug);
    const descriptor = getBookDescriptor(art, 'bn');
    const label = hideType
      ? `[${badges.language === 'en' ? 'English' : 'বাংলা'}]`
      : `[${badges.language === 'en' ? 'English' : 'বাংলা'} · ${bookTypeLabel(badges.type, 'bn')}]`;
    const desc = descriptor ? ` — ${descriptor}` : '';
    return `    <p><a href="${SITE_URL}/diploma/${art.slug}">${escapeHtml(art.titleBn || art.title || art.slug)}</a> ${escapeHtml(label)}${escapeHtml(desc)}</p>`;
  };
  const soon = (text) => `    <p>${escapeHtml(text)}</p>`;

  const sections = [];
  sections.push(`    <h1>${escapeHtml(subject.nameBn)}</h1>`);
  sections.push(
    `    <p>কোড ${code} — ${escapeHtml(subject.nameBn)}: বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর, টপিক-ভিত্তিক গাইড ও সিলেবাস — সব এক জায়গায়।</p>`,
  );
  sections.push(
    `    <p><a href="${SITE_URL}/">হোম</a> — <a href="${SITE_URL}/diploma">ডিআইবি পার্ট ১ ও পার্ট ২-এর সব আর্টিকেল</a></p>`,
  );

  sections.push('    <h2>বিগত সালের প্রশ্ন</h2>');
  if (questionBanks.length > 0) sections.push(questionBanks.map((a) => articleLink(a)).join('\n'));
  else sections.push(soon('শীঘ্রই আসছে — এই সাবজেক্টের বিগত সালের প্রশ্নপত্র এখনো তৈরি হয়নি।'));

  sections.push('    <h2>রিপিট প্রশ্নের উত্তর</h2>');
  if (modelAnswers.length > 0) sections.push(modelAnswers.map((a) => articleLink(a)).join('\n'));
  else sections.push(soon('শীঘ্রই আসছে — রিপিট প্রশ্নের উত্তর এখনো তৈরি হয়নি।'));

  sections.push('    <h2>গাইড</h2>');
  if (guides.length > 0) sections.push(guides.map((a) => articleLink(a)).join('\n'));
  else sections.push(soon('শীঘ্রই আসছে — এই সাবজেক্টের টপিক-ভিত্তিক গাইড এখনো তৈরি হয়নি।'));

  sections.push('    <h2>সিলেবাস</h2>');
  if (diplomaGuide) sections.push(articleLink(diplomaGuide, true));
  else sections.push(soon('শীঘ্রই আসছে।'));

  sections.push('    <h2>PDF লাইব্রেরি</h2>');
  sections.push(
    `    <p><a href="${SITE_URL}/pdf-library">PDF লাইব্রেরি দেখুন</a> — <a href="${SITE_URL}/previous-questions">বিগত বছরের প্রশ্ন</a></p>`,
  );

  sections.push('    <h2>পরীক্ষার ধরন</h2>');
  const rows = EXAM_PATTERN_ROWS.map(
    ([label, value]) =>
      `      <tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`,
  ).join('\n');
  sections.push(`    <table>\n      <tr><th>বিষয়</th><th>বিবরণ</th></tr>\n${rows}\n    </table>`);

  if (faqs.length > 0) {
    sections.push('    <h2>সচরাচর জিজ্ঞাসা</h2>');
    sections.push(
      faqs
        .map(
          (f) =>
            `    <h3>${escapeHtml(f.question)}</h3>\n    <p>${escapeHtml(f.answer)}</p>`,
        )
        .join('\n'),
    );
  }

  sections.push(
    `    <p><a href="${pageUrl}">কোড ${code} — ${escapeHtml(subject.nameBn)} | ইসলামী ব্যাংকিং ডিপ্লোমা</a></p>`,
  );
  return sections.join('\n');
}

/**
 * Build the WebPage + BreadcrumbList JSON-LD for a static non-article
 * route, mirroring the client-side schema in src/utils/seo.ts (same
 * WebPage shape the SPA emits for non-article tabs, same breadcrumb
 * trail). The JSON is escaped the same way as the Article JSON-LD.
 */
function buildStaticPageJsonLd({ title, description, pageUrl, isHome, includeOrganization }) {
  const breadcrumbItems = isHome
    ? [{ '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` }]
    : [
        { '@type': 'ListItem', position: 1, name: 'হোম', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: title, item: pageUrl },
      ];
  // The Organization node is included only on the homepage and /about —
  // those are the entity pages; the other static routes keep WebPage +
  // BreadcrumbList only, as before.
  const graph = [
    {
      '@type': 'WebPage',
      '@id': pageUrl,
      name: title,
      description,
      url: pageUrl,
      inLanguage: ['bn', 'en'],
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
  ];
  if (includeOrganization) graph.push(organizationJsonLd());
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/<\//g, '<\\/');
  return json;
}

function renderPage(options) {
  const t = escapeAttr(options.title);
  const d = escapeAttr(options.description);
  const u = escapeAttr(options.pageUrl);
  const img = escapeAttr(options.imageUrl);
  const alt = escapeAttr(options.imageAlt || options.title);
  const dims =
    options.imageWidth && options.imageHeight
      ? `    <meta property="og:image:width" content="${options.imageWidth}" />\n    <meta property="og:image:height" content="${options.imageHeight}" />\n    <meta property="og:image:type" content="image/jpeg" />\n`
      : '';
  const jsonLd = options.jsonLd
    ? `    <script type="application/ld+json">\n${options.jsonLd}\n    </script>\n`
    : '';
  // A 404 page must never canonicalise itself or refresh to the SPA shell:
  // both would hand the crawler a 200 page for a URL that does not exist.
  const robotsMeta = options.noindex
    ? '    <meta name="robots" content="noindex" />\n'
    : '';
  const canonical = options.noindex
    ? ''
    : `    <link rel="canonical" href="${u}" />\n`;
  // No meta refresh: the prerender is served only to crawlers, at the same
  // URL the visitor would load the SPA from, so a 0s refresh was a
  // redirect signal with no purpose (audit SEO-10).
  const body = options.bodyHtml || `    <h1>${t}</h1>\n    <p><a href="${u}">${t}</a></p>`;
  return `<!doctype html>
<html lang="bn">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${t}</title>
    <meta name="description" content="${d}" />
${robotsMeta}${canonical}${jsonLd}    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:type" content="${options.ogType}" />
    <meta property="og:url" content="${u}" />
    <meta property="og:site_name" content="Islami Banking Diploma" />
    <meta property="og:image" content="${img}" />
    <meta property="og:image:alt" content="${alt}" />
${dims}    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${t}" />
    <meta name="twitter:description" content="${d}" />
    <meta name="twitter:image" content="${img}" />
  </head>
  <body>
${body}
  </body>
</html>
`;
}

// Minimal 404 document for crawlers that request a URL that does not exist
// (unknown article slug, unknown subject code, unknown static page).
// Status 404 + noindex + no canonical + no refresh: a crawler must see a
// hard 404, never the generic site card with a 200.
function sendNotFound(res, pageUrl) {
  const html = renderPage({
    title: 'পৃষ্ঠাটি পাওয়া যায়নি (৪০৪) | ইসলামী ব্যাংকিং ডিপ্লোমা',
    description:
      'এই পৃষ্ঠাটি খুঁজে পাওয়া যায়নি — লিংকটি পরিবর্তিত হয়েছে, মুছে ফেলা হয়েছে, অথবা ঠিকানাটি সঠিকভাবে লেখা হয়নি।',
    pageUrl,
    ogType: 'website',
    imageUrl: SITE_IMAGE,
    imageWidth: SITE_IMAGE_WIDTH,
    imageHeight: SITE_IMAGE_HEIGHT,
    noindex: true,
    bodyHtml: `    <h1>পৃষ্ঠাটি পাওয়া যায়নি</h1>\n    <p>এই ঠিকানায় কোনো পৃষ্ঠা নেই। <a href="${SITE_URL}/">হোমপেজে ফিরুন</a></p>`,
  });
  res.status(404);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(html);
}

export default async function handler(req, res) {
  const rawUrl = typeof req.url === 'string' ? req.url : '/';
  const host =
    req.headers && typeof req.headers.host === 'string'
      ? req.headers.host
      : 'islamibankingdiploma-4f7m.vercel.app';
  const url = new URL(rawUrl, `https://${host}`);

  // Branded social share image (og:image default): DIB + NTRCA card.
  if (url.searchParams.get('image') === 'brand') {
    res.status(200);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.from(BRAND_IMAGE_JPG_BASE64, 'base64'));
    return;
  }
  if (url.searchParams.get('image') === 'hpsm-cover') {
    res.status(200);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.from(HPSM_COVER_JPG_BASE64, 'base64'));
    return;
  }
  if (url.searchParams.get('image') === 'icon') {
    res.status(200);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.from(BRAND_ICON_PNG_BASE64, 'base64'));
    return;
  }

  // /faq for search crawlers: FAQPage JSON-LD from the shared FAQ data.
  // Title matches what the SPA sets for the faq tab; the description is the
  // FAQ section's own Bengali intro line from FaqSection.tsx.
  if (url.searchParams.get('faq') === '1') {
    const html = renderPage({
      title: 'FAQ | ইসলামী ব্যাংকিং ডিপ্লোমা',
      description: trimDescription(
        'আইবিবি ডিপ্লোমা ইন ইসলামিক ব্যাংকিং পরীক্ষা, পাস মার্ক, সিলেবাসের পরিবর্তন এবং চাকরির পাশাপাশি স্টাডি রুটিন সংক্রান্ত জরুরি প্রশ্নের উত্তর।',
      ),
      pageUrl: `${SITE_URL}/faq`,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildFaqJsonLd(),
      bodyHtml: buildFaqBody(),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }

  const rawSlug = url.searchParams.get('slug') || '';

  // Subject hub pages for search + social crawlers: each hub gets its own
  // title, description, self-canonical, WebPage + BreadcrumbList + FAQPage
  // JSON-LD (FAQs from the same subjectFaqs.ts data the SPA renders) and
  // a visible body with the hub's real outbound links, built from the live
  // articles with the SPA's own mapping helpers. Title and description
  // match what SubjectHubPage sets for the same hub. An unknown code
  // falls through to the article/site fallback below, so a bad value can
  // never break the function.
  const subjectCode = url.searchParams.get('subject') || '';
  const subject = subjectCode ? getSubjectByCode(subjectCode) : undefined;
  if (subject) {
    const hubUrl = `${SITE_URL}/subject/${subjectCode}`;
    const hubTitle = `কোড ${subjectCode} — ${subject.nameBn} | ইসলামী ব্যাংকিং ডিপ্লোমা`;
    const hubDescription = `DIB Part ${subject.part} কোড ${subjectCode} (${subject.nameEn}) — বিগত সালের প্রশ্ন, রিপিট প্রশ্নের উত্তর ও সম্পূর্ণ গাইড। পরীক্ষা ৩ ঘণ্টা, পূর্ণমান ১০০, পাস নম্বর ৪৫।`;
    const hubFaqs = getSubjectFaqs(subjectCode);
    const hubArticles = await fetchPublishedArticles();
    const html = renderPage({
      title: hubTitle,
      description: trimDescription(hubDescription),
      pageUrl: hubUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildSubjectHubJsonLd({
        title: hubTitle,
        description: hubDescription,
        pageUrl: hubUrl,
        breadcrumbName: `কোড ${subjectCode} — ${subject.nameBn}`,
        faqs: hubFaqs,
      }),
      bodyHtml: buildSubjectHubBody({
        subject,
        code: subjectCode,
        pageUrl: hubUrl,
        articles: hubArticles,
        faqs: hubFaqs,
      }),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }

  // Unknown subject code (e.g. /subject/999): a crawler must see a hard
  // 404, not the generic site card with a 200.
  if (subjectCode) {
    sendNotFound(res, `${SITE_URL}/subject/${subjectCode}`);
    return;
  }

  // Static non-article routes for search crawlers: each gets its own
  // title, description, self-canonical and WebPage + BreadcrumbList
  // JSON-LD from STATIC_PAGES. An unknown ?page= value falls through to
  // the article/site fallback below, so a bad value can never break the
  // function.
  const page = url.searchParams.get('page') || '';
  // Prayer-times pages for search + social crawlers: /namaz-somoy
  // (+ /:city) and /ramadan-calendar-2027. Times are computed server-side
  // with the same adhan method the SPA uses (Karachi 18°, Hanafi Asr,
  // Asia/Dhaka) for the Dhaka date, so Googlebot sees the actual times in
  // HTML. An unknown city slug is a hard 404 (the SPA falls back to Dhaka
  // for humans instead — see App.tsx).
  if (page === 'namaz-somoy' || page === 'ramadan-calendar-2027') {
    const cityParam = url.searchParams.get('city') || '';
    if (page === 'namaz-somoy' && cityParam && !isPrayerDistrictId(cityParam)) {
      sendNotFound(res, `${SITE_URL}/namaz-somoy/${cityParam}`);
      return;
    }
    const district = getDistrict(page === 'namaz-somoy' ? cityParam : null);
    const parts = getDhakaParts(new Date());
    const pageUrl =
      page === 'ramadan-calendar-2027'
        ? `${SITE_URL}/ramadan-calendar-2027`
        : cityParam
          ? `${SITE_URL}/namaz-somoy/${cityParam}`
          : `${SITE_URL}/namaz-somoy`;
    let title;
    let description;
    let bodyHtml;
    let faqs;
    let breadcrumbName;
    if (page === 'ramadan-calendar-2027') {
      const rows = getRamadanCalendar2027(district);
      title = `রমজান ক্যালেন্ডার ২০২৭ ${district.nameBn} | সেহরি ও ইফতারের সময়সূচি`;
      description = trimDescription(
        `রমজান ২০২৭ (১৪৪৮ হিজরি) — ${district.nameBn} ১ রমজান (৯ ফেব্রুয়ারি) সেহরির শেষ সময় ${formatTimeBn(rows[0].sehriEnd)}, ইফতার ${formatTimeBn(rows[0].iftar)}; শেষ রোজা ১০ মার্চ সেহরি ${formatTimeBn(rows[29].sehriEnd)}, ইফতার ${formatTimeBn(rows[29].iftar)}। চাঁদ দেখা সাপেক্ষে তারিখ বদলাতে পারে।`,
      );
      faqs = RAMADAN_FAQS;
      breadcrumbName = 'রমজান ক্যালেন্ডার ২০২৭';
      bodyHtml = buildRamadanBody({ district, rows, pageUrl });
    } else {
      const times = getDayTimes(district, parts.y, parts.m, parts.d);
      title = cityParam
        ? `${district.nameBn} জেলার নামাজের সময়, সেহরি ও ইফতারের সময়`
        : `আজকের নামাজের সময় ${district.nameBn} | সেহরি ও ইফতারের সময়`;
      description = trimDescription(
        `আজ ${getGregorianLineBn(parts.y, parts.m, parts.d)} ${district.nameBn} — ফজর ${formatTimeBn(times.fajr)}, সেহরির শেষ সময় ${formatTimeBn(times.sehriEnd)}, ইফতার ${formatTimeBn(times.iftar)}। হানাফী মাযহাব, ফজর ১৮°।`,
      );
      faqs = PRAYER_FAQS;
      breadcrumbName = 'নামাজের সময়';
      bodyHtml = buildPrayerBody({ district, parts, times, pageUrl });
    }
    const html = renderPage({
      title,
      description,
      pageUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildPrayerJsonLd({
        title,
        description: description.trim().replace(/\s+/g, ' '),
        pageUrl,
        breadcrumbName,
        faqs,
      }),
      bodyHtml,
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }
  // Dua library for search + social crawlers: /dua (hub) and
  // /dua/:slug. An unknown slug is a hard 404 (the SPA 404s it too —
  // it never falls back to the hub).
  if (page === 'dua') {
    const slugParam = url.searchParams.get('slug') || '';
    if (slugParam && !isDuaSlug(slugParam)) {
      sendNotFound(res, `${SITE_URL}/dua/${slugParam}`);
      return;
    }
    if (!slugParam) {
      const pageUrl = `${SITE_URL}/dua`;
      const title = 'দোয়ার ভান্ডার | প্রতিদিনের দোয়া, আরবি, উচ্চারণ ও অর্থসহ';
      const description = trimDescription(
        `প্রতিদিনের দোয়া, সকাল-সন্ধ্যার জিকির, নামাজ, বিপদ ও রমজানের ${toBnDigits(duas.length)}টি যাচাই করা দোয়া — আরবি, উচ্চারণ, অর্থ ও সহিহ উৎসসহ।`,
      );
      const html = renderPage({
        title,
        description,
        pageUrl,
        ogType: 'website',
        imageUrl: SITE_IMAGE,
        imageWidth: SITE_IMAGE_WIDTH,
        imageHeight: SITE_IMAGE_HEIGHT,
        jsonLd: buildDuaJsonLd({
          title,
          description: description.trim().replace(/\s+/g, ' '),
          pageUrl,
          breadcrumbName: 'দোয়ার ভান্ডার',
          faqs: [],
          isHub: true,
        }),
        bodyHtml: buildDuaHubBody({ pageUrl }),
      });
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(html);
      return;
    }
    const dua = getDuaBySlug(slugParam);
    const pageUrl = `${SITE_URL}/dua/${dua.slug}`;
    const title = `${dua.titleBn} | দোয়ার ভান্ডার`;
    const description = trimDescription(
      `${dua.titleBn} — ${dua.meaning} উৎস: ${dua.sourceCollection} ${dua.sourceNumber} (${dua.sourceGrading})।`,
    );
    const html = renderPage({
      title,
      description,
      pageUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildDuaJsonLd({
        title,
        description: description.trim().replace(/\s+/g, ' '),
        pageUrl,
        breadcrumbName: dua.titleBn,
        faqs: dua.faqs || [],
        isHub: false,
      }),
      bodyHtml: buildDuaBody({ dua, pageUrl }),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }
  // Islamic names for search + social crawlers: /islamic-names (hub),
  // /islamic-names/chele|meye (gender pages) and
  // /islamic-names/chele|meye/:letter (letter pages). An invalid gender,
  // an unknown letter, or a letter with no names is a hard 404 (the SPA
  // 404s it too — it never falls back to the hub).
  if (page === 'islamic-names') {
    const genderParam = url.searchParams.get('gender') || '';
    const letterParam = url.searchParams.get('letter') || '';
    const sendNamesPage = ({ title, description, pageUrl, breadcrumbName, isHub, hubName, hubUrl, bodyHtml }) => {
      const html = renderPage({
        title,
        description,
        pageUrl,
        ogType: 'website',
        imageUrl: SITE_IMAGE,
        imageWidth: SITE_IMAGE_WIDTH,
        imageHeight: SITE_IMAGE_HEIGHT,
        jsonLd: buildHadithJsonLd({
          title,
          description: description.trim().replace(/\s+/g, ' '),
          pageUrl,
          breadcrumbName,
          isHub,
          hubName,
          hubUrl,
        }),
        bodyHtml,
      });
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(html);
    };
    if (!genderParam && !letterParam) {
      const pageUrl = `${SITE_URL}/islamic-names`;
      const title = 'ইসলামিক নাম | ছেলে ও মেয়েদের অর্থসহ ইসলামিক নামের তালিকা';
      const description = trimDescription(
        `ছেলে ও মেয়েদের ${islamicNames.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ। অক্ষর ধরে বা খুঁজে পছন্দের নাম বের করুন।`,
      );
      sendNamesPage({
        title,
        description,
        pageUrl,
        breadcrumbName: 'ইসলামিক নাম',
        isHub: true,
        bodyHtml: buildNamesHubBody({ pageUrl }),
      });
      return;
    }
    if (genderParam !== 'chele' && genderParam !== 'meye') {
      sendNotFound(res, `${SITE_URL}/islamic-names`);
      return;
    }
    const genderNames = getNamesByGender(genderParam);
    if (!letterParam) {
      const pageUrl = `${SITE_URL}/islamic-names/${genderParam}`;
      const title = `${genderLabel(genderParam)} ইসলামিক নাম | অর্থসহ`;
      const description = trimDescription(
        `${genderLabel(genderParam)} ${genderNames.length}টি যাচাই করা ইসলামিক নাম — বাংলা নাম, আরবি, অর্থ ও উৎসসহ।`,
      );
      sendNamesPage({
        title,
        description,
        pageUrl,
        breadcrumbName: `${genderLabel(genderParam)} ইসলামিক নাম`,
        isHub: false,
        hubName: 'ইসলামিক নাম',
        hubUrl: `${SITE_URL}/islamic-names`,
        bodyHtml: `    <h1>${escapeHtml(title)}</h1>\n    <p>${escapeHtml(description.trim().replace(/\s+/g, ' '))}</p>\n${buildNamesListBody({ names: genderNames, pageUrl, backUrl: `${SITE_URL}/islamic-names`, backLabel: 'সব ইসলামিক নাম' })}`,
      });
      return;
    }
    if (!isLetterPage(genderParam, letterParam)) {
      sendNotFound(res, `${SITE_URL}/islamic-names/${genderParam}/${letterParam}`);
      return;
    }
    const names = getNamesByGenderLetter(genderParam, letterParam);
    const letterTitle = letterPageTitle(genderParam, names[0].letter);
    const pageUrl = `${SITE_URL}/islamic-names/${genderParam}/${letterParam}`;
    const title = `${letterTitle} | অর্থসহ`;
    const sample = names.slice(0, 3).map((n) => n.nameBn).join(', ');
    const description = trimDescription(
      `${letterTitle} — ${names.length}টি যাচাই করা নাম: ${sample}সহ আরও অনেক — বাংলা নাম, আরবি ও অর্থসহ।`,
    );
    sendNamesPage({
      title,
      description,
      pageUrl,
      breadcrumbName: letterTitle,
      isHub: false,
      hubName: 'ইসলামিক নাম',
      hubUrl: `${SITE_URL}/islamic-names`,
      bodyHtml: `    <h1>${escapeHtml(title)}</h1>\n    <p>${escapeHtml(description.trim().replace(/\s+/g, ' '))}</p>\n${buildNamesListBody({ names, pageUrl, backUrl: `${SITE_URL}/islamic-names/${genderParam}`, backLabel: `${genderLabel(genderParam)} সব নাম দেখুন` })}`,
    });
    return;
  }
  // Hajj & Umrah guide for search + social crawlers: /hajj-umrah
  // (hub) and /hajj-umrah/:slug (step pages). An unknown slug is a
  // hard 404 (the SPA 404s it too — it never falls back to the hub).
  if (page === 'hajj-umrah') {
    const slugParam = url.searchParams.get('slug') || '';
    if (slugParam && !isHajjStepSlug(slugParam)) {
      sendNotFound(res, `${SITE_URL}/hajj-umrah/${slugParam}`);
      return;
    }
    const sendHajjPage = ({ title, description, pageUrl, breadcrumbName, faqs, isHub, bodyHtml }) => {
      const html = renderPage({
        title,
        description,
        pageUrl,
        ogType: 'website',
        imageUrl: SITE_IMAGE,
        imageWidth: SITE_IMAGE_WIDTH,
        imageHeight: SITE_IMAGE_HEIGHT,
        jsonLd: buildHajjJsonLd({
          title,
          description: description.trim().replace(/\s+/g, ' '),
          pageUrl,
          breadcrumbName,
          faqs: faqs || [],
          isHub,
        }),
        bodyHtml,
      });
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(html);
    };
    if (!slugParam) {
      const pageUrl = `${SITE_URL}/hajj-umrah`;
      const title = 'হজ্জ ও ওমরাহ গাইড | ধাপে ধাপে হজ্জের নিয়ম, দোয়া ও প্রয়োজনীয় তথ্য';
      const description = trimDescription(
        'হজ্জ ও ওমরাহর ধাপে ধাপে গাইড — ইহরাম, তাওয়াফ, সাঈ, মিনা, আরাফাত, মুজদালিফা, জামারাত, কুরবানি ও বিদায়ী তাওয়াফ; প্রয়োজনীয় কাগজপত্র, প্যাকিং তালিকা, সাধারণ ভুল ও প্রশ্নোত্তরসহ। হজ্জ ২০২৭ সম্ভাব্য ১৪–১৯ মে।',
      );
      sendHajjPage({
        title,
        description,
        pageUrl,
        breadcrumbName: 'হজ্জ ও ওমরাহ গাইড',
        faqs: hajjHub.faqs,
        isHub: true,
        bodyHtml: buildHajjHubBody({ pageUrl }),
      });
      return;
    }
    const step = getHajjStepBySlug(slugParam);
    const pageUrl = `${SITE_URL}/hajj-umrah/${step.slug}`;
    const title = `${step.titleBn} | হজ্জ ও ওমরাহ গাইড`;
    const description = trimDescription(`${step.titleBn} — ${step.intro}`);
    sendHajjPage({
      title,
      description,
      pageUrl,
      breadcrumbName: step.titleBn,
      faqs: step.faqs,
      isHub: false,
      bodyHtml: buildHajjStepBody({ step, pageUrl }),
    });
    return;
  }
  // Daily hadith + bisoy ayat-hadith for search + social crawlers:
  // /ajker-hadis (date-driven content at request time) and
  // /bisoy-ayat-hadis (hub) + /bisoy-ayat-hadis/:slug. An unknown slug
  // is a hard 404 (the SPA 404s it too — it never falls back to the hub).
  if (page === 'ajker-hadis') {
    const { entry, isToday } = getTodayHadiths();
    const pageUrl = `${SITE_URL}/ajker-hadis`;
    const title = 'আজকের হাদীস | প্রতিদিন ৪টি যাচাই করা হাদীস';
    const description = trimDescription(
      `${entry.hadiths[0] ? entry.hadiths[0].bengali : ''} উৎস: ${entry.hadiths[0] ? entry.hadiths[0].source : ''}। প্রতিদিন ৪টি যাচাই করা হাদীস — আরবি, বাংলা অর্থ ও সহিহ উৎসসহ।`,
    );
    const html = renderPage({
      title,
      description,
      pageUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildHadithJsonLd({
        title,
        description: description.trim().replace(/\s+/g, ' '),
        pageUrl,
        breadcrumbName: 'আজকের হাদীস',
        isHub: true,
      }),
      bodyHtml: buildAjkerHadithBody({ entry, pageUrl }),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }
  if (page === 'bisoy-ayat-hadis') {
    const slugParam = url.searchParams.get('slug') || '';
    if (slugParam && !isBisoyTopicSlug(slugParam)) {
      sendNotFound(res, `${SITE_URL}/bisoy-ayat-hadis/${slugParam}`);
      return;
    }
    if (!slugParam) {
      const pageUrl = `${SITE_URL}/bisoy-ayat-hadis`;
      const title = 'বিষয়ভিত্তিক আয়াত ও হাদীস | ৫৩২টি বিষয়ে কুরআন ও হাদীস';
      const description = trimDescription(
        `বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২টি বিষয়ের সংকলন। ${bisoyTopics.length}টি বিষয় প্রকাশিত: ঈমান, তাওহিদ, সালাত, যাকাত, সাওম, হজসহ — আরবি, অনুবাদ ও যাচাই করা উৎসসহ।`,
      );
      const html = renderPage({
        title,
        description,
        pageUrl,
        ogType: 'website',
        imageUrl: SITE_IMAGE,
        imageWidth: SITE_IMAGE_WIDTH,
        imageHeight: SITE_IMAGE_HEIGHT,
        jsonLd: buildHadithJsonLd({
          title,
          description: description.trim().replace(/\s+/g, ' '),
          pageUrl,
          breadcrumbName: 'বিষয়ভিত্তিক আয়াত ও হাদীস',
          isHub: true,
        }),
        bodyHtml: buildBisoyHubBody({ pageUrl }),
      });
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(html);
      return;
    }
    const topic = getBisoyTopicBySlug(slugParam);
    const pageUrl = `${SITE_URL}/bisoy-ayat-hadis/${topic.slug}`;
    const title = `${topic.searchTitle} | বিষয়ভিত্তিক আয়াত ও হাদীস`;
    const description = trimDescription(
      `${topic.searchTitle} — ${topic.ayatCount}টি আয়াত ও ${topic.hadithCount}টি হাদীস, আরবি, অনুবাদ ও যাচাই করা উৎসসহ।`,
    );
    const html = renderPage({
      title,
      description,
      pageUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildHadithJsonLd({
        title,
        description: description.trim().replace(/\s+/g, ' '),
        pageUrl,
        breadcrumbName: topic.titleBn,
        isHub: false,
        hubName: 'বিষয়ভিত্তিক আয়াত ও হাদীস',
        hubUrl: `${SITE_URL}/bisoy-ayat-hadis`,
      }),
      bodyHtml: buildBisoyTopicBody({ topic, pageUrl }),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }
  // /exam (hub) + /exam/:slug. An unknown slug is a hard 404 (the SPA
  // 404s it too — it never falls back to the hub). The prerender lists
  // exam meta only — questions and correct-answer keys are never rendered.
  if (page === 'exam') {
    const slugParam = url.searchParams.get('slug') || '';
    if (slugParam && !isExamSlug(slugParam)) {
      sendNotFound(res, `${SITE_URL}/exam/${slugParam}`);
      return;
    }
    if (!slugParam) {
      const pageUrl = `${SITE_URL}/exam`;
      const title = 'পরীক্ষা কেন্দ্র | MCQ মক টেস্ট, টাইমার ও মেধাতালিকা';
      const description = trimDescription(
        'যাচাই করা প্রশ্নে MCQ মক টেস্ট — সময় ধরে পরীক্ষা দিন, স্কোর ও সঠিক উত্তর দেখুন, মেধাতালিকায় নিজের জায়গা খুঁজুন। অ্যাকাউন্ট লাগে না।',
      );
      const html = renderPage({
        title,
        description,
        pageUrl,
        ogType: 'website',
        imageUrl: EXAM_IMAGE,
        imageWidth: EXAM_IMAGE_WIDTH,
        imageHeight: EXAM_IMAGE_HEIGHT,
        jsonLd: buildStaticPageJsonLd({
          title,
          description: description.trim().replace(/\s+/g, ' '),
          pageUrl,
          isHome: false,
        }),
        bodyHtml: buildExamHubBody({ pageUrl }),
      });
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(html);
      return;
    }
    const exam = getExamMetaBySlug(slugParam);
    const pageUrl = `${SITE_URL}/exam/${exam.slug}`;
    const title = `${exam.titleBn} | পরীক্ষা কেন্দ্র`;
    const description = trimDescription(
      `${exam.descriptionBn} ${toBnDigits(exam.questionCount)}টি প্রশ্ন · ${toBnDigits(exam.durationMinutes)} মিনিট · পাস ${toBnDigits(exam.passPercent)}%।`,
    );
    const html = renderPage({
      title,
      description,
      pageUrl,
      ogType: 'website',
      imageUrl: EXAM_IMAGE,
      imageWidth: EXAM_IMAGE_WIDTH,
      imageHeight: EXAM_IMAGE_HEIGHT,
      jsonLd: buildStaticPageJsonLd({
        title,
        description: description.trim().replace(/\s+/g, ' '),
        pageUrl,
        isHome: false,
      }),
      bodyHtml: buildExamPageBody({ exam, pageUrl }),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }
  // /medha (hub) + /medha/:slug — free book series. Unknown slug = 404.
  if (page === 'medha') {
    const slugParam = url.searchParams.get('slug') || '';
    if (slugParam && !isMedhaSlug(slugParam)) {
      sendNotFound(res, `${SITE_URL}/medha/${slugParam}`);
      return;
    }
    if (!slugParam) {
      const pageUrl = `${SITE_URL}/medha`;
      const title = 'মেধা সিরিজ — বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ফ্রি বই';
      const description = trimDescription(
        'বিষয়ভিত্তিক প্রশ্ন, উত্তর ও বিস্তারিত ব্যাখ্যার মেধা সিরিজের বই — বাংলা, ইংরেজি, গণিত, সাধারণ জ্ঞান, বিজ্ঞান। সব বই সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।',
      );
      const html = renderPage({
        title,
        description,
        pageUrl,
        ogType: 'website',
        imageUrl: medhaCoverImage(medhaBooks[0]),
        imageWidth: 800,
        imageHeight: 1132,
        jsonLd: buildStaticPageJsonLd({
          title,
          description: description.trim().replace(/\s+/g, ' '),
          pageUrl,
          isHome: false,
        }),
        bodyHtml: buildMedhaHubBody({ pageUrl }),
      });
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(html);
      return;
    }
    const book = getMedhaBookBySlug(slugParam);
    const pageUrl = `${SITE_URL}/medha/${book.slug}`;
    const title = `${book.titleBn} — ফ্রি PDF ডাউনলোড | মেধা সিরিজ`;
    const description = trimDescription(
      `${book.descriptionBn} ${toBnDigits(book.pages)} পৃষ্ঠা, ${toBnDigits(book.questions.toLocaleString('en-US'))}টি প্রশ্ন। সম্পূর্ণ বিনামূল্যে ডাউনলোড করুন।`,
    );
    const html = renderPage({
      title,
      description,
      pageUrl,
      ogType: 'website',
      imageUrl: medhaCoverImage(book),
      imageWidth: 800,
      imageHeight: 1132,
      jsonLd: buildStaticPageJsonLd({
        title,
        description: description.trim().replace(/\s+/g, ' '),
        pageUrl,
        isHome: false,
      }),
      bodyHtml: buildMedhaBookBody({ book, pageUrl }),
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }
  if (page && Object.prototype.hasOwnProperty.call(STATIC_PAGES, page)) {
    const meta = STATIC_PAGES[page];
    // The 'home' entry is the root route: its canonical is the bare
    // site URL, and it gets the visible H1 + intro body so non-JS
    // crawlers see the same heading and text as a human visitor.
    const isHome = page === 'home';
    const pageUrl = isHome ? `${SITE_URL}/` : `${SITE_URL}/${page}`;
    const html = renderPage({
      title: meta.title,
      description: trimDescription(meta.description),
      pageUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: buildStaticPageJsonLd({
        title: meta.title,
        description: meta.description.trim().replace(/\s+/g, ' '),
        pageUrl,
        isHome,
        // Organization entity node on the homepage and /about only.
        includeOrganization: isHome || page === 'about',
      }),
      bodyHtml: isHome
        ? buildHomeBody()
        : page === 'job-circulars'
          ? buildJobCircularsBody(await fetchPublishedArticles())
          : page === 'zakat-calculator'
            ? buildZakatBody(await fetchGoldPrice())
            : HUB_INTROS[page]
              ? buildHubBody(page, await fetchPublishedArticles())
              : undefined,
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }

  // Unknown ?page= value: hard 404, not the generic site card.
  if (page) {
    sendNotFound(res, `${SITE_URL}/${page}`);
    return;
  }

  // Resource deep links (/questions/<resource-id>) for crawlers (audit
  // SEO-1): a known resource gets its own title, description,
  // self-canonical and WebPage + BreadcrumbList JSON-LD; an unknown id
  // gets a hard 404. The SPA matches by resource id or by the slug
  // inside data, so both are tried. A failed lookup falls through to
  // the generic 200 below, so a backend hiccup never 404s a real file.
  const rawResource = url.searchParams.get('resource') || '';
  if (rawResource) {
    let resource = null;
    let resourceLookupCompleted = false;
    try {
      const lookups = [
        { key: 'id', value: `eq.${rawResource}` },
        { key: 'data->>slug', value: `eq.${rawResource}` },
      ];
      for (const lookup of lookups) {
        const qs = new URLSearchParams();
        qs.set('select', 'data');
        qs.set(lookup.key, lookup.value);
        qs.set('limit', '1');
        const response = await fetch(`${SUPABASE_URL}/rest/v1/resources?${qs.toString()}`, {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
          },
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) continue;
        resourceLookupCompleted = true;
        const rows = await response.json();
        if (Array.isArray(rows) && rows.length > 0) {
          resource = rows[0].data || {};
          break;
        }
      }
    } catch {
      resource = null;
    }
    const resourceUrl = `${SITE_URL}/questions/${encodeURIComponent(rawResource)}`;
    if (resourceLookupCompleted && !resource) {
      sendNotFound(res, resourceUrl);
      return;
    }
    const resourceTitle = (resource && (resource.titleBn || resource.title)) || SITE_TITLE;
    const resourceDescription = trimDescription(
      (resource && (resource.descriptionBn || resource.description)) || SITE_DESCRIPTION,
    );
    const html = renderPage({
      title: resourceTitle,
      description: resourceDescription,
      pageUrl: resourceUrl,
      ogType: 'website',
      imageUrl: SITE_IMAGE,
      imageWidth: SITE_IMAGE_WIDTH,
      imageHeight: SITE_IMAGE_HEIGHT,
      jsonLd: resource
        ? buildStaticPageJsonLd({
            title: resourceTitle,
            description: resourceDescription,
            pageUrl: resourceUrl,
            isHome: false,
            includeOrganization: false,
          })
        : '',
      bodyHtml: `    <h1>${escapeHtml(resourceTitle)}</h1>\n    <p><a href="${SITE_URL}/pdf-library">PDF লাইব্রেরি</a></p>\n    <p><a href="${resourceUrl}">${escapeHtml(resourceTitle)}</a></p>`,
    });
    res.status(200);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(html);
    return;
  }

  // The SPA serves article deep links at /articles/:slug as well as
  // /diploma/:slug (vercel.json rewrites the former for crawlers to
  // ?slug=<slug>&section=articles). The article's tags then use the
  // /articles/<slug> URL, matching the SPA's own canonical for that
  // path (src/utils/seo.ts canonicalises to the request pathname);
  // without ?section= the /diploma/<slug> URL is used, as before.
  const section = url.searchParams.get('section') === 'articles' ? 'articles' : 'diploma';
  const slug = SLUG_RE.test(rawSlug) ? rawSlug : '';
  const articleUrl = slug ? `${SITE_URL}/${section}/${slug}` : SITE_URL;

  // A slug that fails the format check can never be a real article.
  if (rawSlug && !slug) {
    sendNotFound(res, `${SITE_URL}/${section}/${rawSlug}`);
    return;
  }

  let article = null;
  // True only when the Supabase lookup itself completed (response ok +
  // rows parsed). A failed lookup must NOT 404: it falls through to the
  // generic 200 below, so a backend hiccup never 404s a real article.
  let lookupCompleted = false;
  if (slug) {
    try {
      const qs = new URLSearchParams();
      qs.set('select', 'data,cover_image,updated_at');
      qs.set('data->>slug', `eq.${slug}`);
      qs.set('limit', '1');
      const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs.toString()}`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        lookupCompleted = true;
        const rows = await response.json();
        if (rows.length > 0) {
          article = { ...(rows[0].data || {}) };
          if (!article.coverImage && rows[0].cover_image) {
            article.coverImage = rows[0].cover_image;
          }
          // Real last-modified for the Article JSON-LD (audit SEO-11);
          // the row's updated_at is what the sitemap uses as lastmod.
          if (rows[0].updated_at) article.updatedAt = rows[0].updated_at;
        }
      }
    } catch {
      // Any fetch failure falls through to the site-wide tags below.
      article = null;
    }
  }

  // Unknown slug: the lookup ran and found nothing — hard 404.
  if (slug && lookupCompleted && !article) {
    sendNotFound(res, articleUrl);
    return;
  }

  const title = (article && (article.titleBn || article.title)) || SITE_TITLE;
  const description = trimDescription(
    (article && (article.summaryBn || article.summary)) || SITE_DESCRIPTION,
  );
  const image = pickImage(article && article.coverImage);

  // Article + BreadcrumbList JSON-LD for search crawlers. The schema
  // description uses the full summary (the meta description above is the
  // trimmed 125-char version). Only emitted when a real article was found.
  const jsonLd = article
    ? buildArticleJsonLd({
        title,
        description: ((article.summaryBn || article.summary) || SITE_DESCRIPTION)
          .trim()
          .replace(/\s+/g, ' '),
        pageUrl: articleUrl,
        imageUrl: image.url,
        author: article.author,
        datePublished: article.publishedDate || article.publishedAt || '',
        dateModified: article.updatedAt || '',
        section,
      })
    : '';

  const html = renderPage({
    title,
    description,
    pageUrl: articleUrl,
    ogType: article ? 'article' : 'website',
    imageUrl: image.url,
    imageWidth: image.width,
    imageHeight: image.height,
    jsonLd,
    // Related-reading links for Googlebot (same links a visitor sees in
    // the SPA's "আরও পড়ুন" block), plus the first ~600 words of the
    // article body and a visible published/updated line (GEO fix #1).
    // Articles without entries keep the default self-link-only body.
    bodyHtml: article
      ? buildArticleBody({
          title,
          pageUrl: articleUrl,
          slug,
          body: article.contentMarkdownBn,
          publishedDate: article.publishedDate || article.publishedAt || '',
          updatedAt: article.updatedAt || '',
        })
      : undefined,
  });

  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(html);
}

// Named exports for local unit tests only (scripts that import this
// module to check the prerender helpers). Vercel uses the default
// export above as the handler and ignores these.
export {
  sanitizePrerenderHtml,
  markdownToHtmlPrerender,
  truncatePrerenderHtml,
  prerenderArticleBodyHtml,
  formatPrerenderDate,
};
