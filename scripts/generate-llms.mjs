/**
 * Generate public/llms.txt — the concise AI index of the site
 * (llmstxt.org convention: llms.txt is the concise index, llms-full.txt
 * carries the fuller content with per-article summaries).
 *
 * GEO follow-up (5 Dec 2026): the old llms.txt was hand-maintained and
 * stale — it lacked the 106 English book and mislabelled the 105 Bengali
 * book under "English model-answer books". This generator rebuilds the
 * file from the LIVE article list, so it cannot go stale again.
 *
 * What it does: fetches the published articles from Supabase (same
 * listing rule as api/og.js and api/sitemap.js: skip the
 * 'article-publish' seed and rows with is_published explicitly false)
 * and writes every article into exactly one section, classified by slug:
 *   - model-answer books (Bengali vs English: slug contains 'english')
 *   - complete guides (Bengali vs English, site-wide guide first)
 *   - past question banks (codes 101–106)
 *   - other articles, grouped by category
 * plus the 12 subject hubs (from server-data/subjectHubs.js) and the FAQs
 * (from src/data/faq.json, question + one-line answer).
 *
 * Nothing is invented: every entry comes from the live Supabase rows
 * or the repo files above. The generated sections sit between
 * BEGIN/END GENERATED markers so scripts/generate-llms-full.mjs can
 * strip them from its base and append its enriched versions instead
 * of duplicating the links.
 *
 * Run manually after publishing new articles:
 *   node scripts/generate-llms.mjs
 * Deliberately NOT in the `prebuild` chain: it fetches Supabase over
 * the network, and a network hiccup must never break the site build.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SUBJECTS } from '../server-data/subjectHubs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const SITE_URL = 'https://islamibankingdiploma-4f7m.vercel.app';
const SUPABASE_URL = 'https://cdgkjgjltlrihipnvpxb.supabase.co';
// Public publishable key (already public: embedded in the live JS bundle).
const SUPABASE_KEY = 'sb_publishable_LOWfR5rUGwFsaj68oam1Mw_B2zwlyCF';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

const MARKER_BEGIN = '<!-- BEGIN GENERATED SECTIONS: node scripts/generate-llms.mjs -->';
const MARKER_END = '<!-- END GENERATED SECTIONS -->';

function oneLine(text, max = 200) {
  const clean = String(text || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut) + '…';
}

function codeOf(slug) {
  const m = slug.match(/(\d{3})/);
  return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
}

function byCodeThenSlug(a, b) {
  const byCode = codeOf(a.slug) - codeOf(b.slug);
  return byCode !== 0 ? byCode : a.slug.localeCompare(b.slug);
}

function byDateDescThenSlug(a, b) {
  const byDate = String(b.pub || '').localeCompare(String(a.pub || ''));
  return byDate !== 0 ? byDate : a.slug.localeCompare(b.slug);
}

function linkLine(a) {
  const title = a.titleBn || a.title || a.slug;
  return `- [${title}](${SITE_URL}/diploma/${a.slug})`;
}

async function fetchPublishedArticles() {
  const qs = new URLSearchParams();
  qs.set('select', 'data,is_published,updated_at');
  qs.set('limit', '1000');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs.toString()}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Supabase articles fetch failed: HTTP ${response.status}`);
  }
  const rows = await response.json();
  const articles = [];
  for (const row of rows) {
    const data = (row && row.data) || {};
    const slug = data.slug;
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue;
    if (slug === 'article-publish') continue;
    if (row.is_published === false) continue;
    articles.push({
      slug,
      titleBn: data.titleBn || '',
      title: data.title || '',
      category: data.categoryBn || data.category || 'Other',
      pub: data.publishedDate || data.publishedAt || '',
    });
  }
  return articles;
}

function buildGeneratedSections(articles, faqs) {
  const isEnglish = (a) => a.slug.includes('english');
  const isBank = (a) => a.slug.includes('question-bank');
  const isGuide = (a) => a.slug.includes('guide');
  const isBook = (a) =>
    (a.slug.includes('model-answers') || a.slug.includes('repeated')) &&
    !isBank(a) &&
    !isGuide(a);

  const booksBn = articles.filter((a) => isBook(a) && !isEnglish(a)).sort(byCodeThenSlug);
  const booksEn = articles.filter((a) => isBook(a) && isEnglish(a)).sort(byCodeThenSlug);
  const guidesBn = articles.filter((a) => isGuide(a) && !isEnglish(a)).sort(byCodeThenSlug);
  const guidesEn = articles.filter((a) => isGuide(a) && isEnglish(a)).sort(byCodeThenSlug);
  const banks = articles.filter(isBank).sort(byCodeThenSlug);
  const other = articles
    .filter((a) => !isBook(a) && !isGuide(a) && !isBank(a))
    .sort(byDateDescThenSlug);

  const sections = [];

  sections.push(
    `## Model-answer books (Bengali) — DIB Part 1 (${booksBn.length})`,
    '',
    ...booksBn.map(linkLine),
    '',
  );
  sections.push(
    `## Model-answer books (English) — DIB Part 1 (${booksEn.length})`,
    '',
    ...booksEn.map(linkLine),
    '',
  );
  sections.push(
    `## Complete guides (Bengali) — DIB Part 1 (${guidesBn.length})`,
    '',
    ...guidesBn.map(linkLine),
    '',
  );
  sections.push(
    `## Complete guides (English) — DIB Part 1 (${guidesEn.length})`,
    '',
    ...guidesEn.map(linkLine),
    '',
  );
  sections.push(
    `## Past question banks (all codes 101–106, Sep 2016–May 2026) (${banks.length})`,
    '',
    ...banks.map(linkLine),
    '',
  );

  // Subject hubs.
  const hubLines = ['## Subject hubs (DIB Part 1 & Part 2)', ''];
  for (const s of SUBJECTS) {
    hubLines.push(
      `- [Code ${s.code} — ${s.nameBn} (DIB Part ${s.part})](${SITE_URL}/subject/${s.code})`,
    );
  }
  hubLines.push('');
  sections.push(hubLines.join('\n'));

  // Other articles, grouped by category (first-seen order, newest first).
  const byCategory = new Map();
  for (const a of other) {
    if (!byCategory.has(a.category)) byCategory.set(a.category, []);
    byCategory.get(a.category).push(a);
  }
  const otherLines = [`## Other articles (${other.length})`, ''];
  for (const [cat, list] of byCategory) {
    otherLines.push(`### ${cat}`, '');
    for (const a of list) otherLines.push(linkLine(a));
    otherLines.push('');
  }
  sections.push(otherLines.join('\n'));

  // FAQs (question + one-line answer; full answers live in llms-full.txt).
  const faqLines = ['## Frequently asked questions', ''];
  for (const item of faqs) {
    faqLines.push(`### ${item.questionBn}`, '');
    faqLines.push(oneLine(item.answerBn || '', 200));
    faqLines.push('');
  }
  sections.push(faqLines.join('\n'));

  return {
    text: sections.join('\n'),
    counts: {
      booksBn: booksBn.length,
      booksEn: booksEn.length,
      guidesBn: guidesBn.length,
      guidesEn: guidesEn.length,
      banks: banks.length,
      other: other.length,
      listed: booksBn.length + booksEn.length + guidesBn.length + guidesEn.length + banks.length + other.length,
    },
    englishSlugs: new Set(booksEn.map((a) => a.slug).concat(guidesEn.map((a) => a.slug))),
  };
}

const STATIC_HEAD = `# Islami Banking Diploma

> ইসলামী ব্যাংকিং ডিপ্লোমা — Diploma in Islamic Banking (DIB) পরীক্ষার উন্মুক্ত পাঠাগার।
> Free PDF library and study resources for the Diploma in Islamic Banking (DIB) in Bangladesh.

## What this site is

A free educational library for DIB candidates (Institute of Bankers, Bangladesh) and Islamic banking students: past question papers with model answers, study notes, and bilingual (Bengali/English) articles on Islamic banking, Islamic economics, fiqh, and BFIU circulars.

## Key pages

- [Home](${SITE_URL}/)
- [Diploma guide (DIB Part 1 & Part 2 — subjects, exam pattern, preparation)](${SITE_URL}/diploma/banking-diploma-guide-dib-part-1-part-2)
- [DIB Part 1 articles and books](${SITE_URL}/diploma)
- [PDF library (all books and model answers)](${SITE_URL}/pdf-library)
- [Previous years' questions](${SITE_URL}/previous-questions)
- [Mock tests](${SITE_URL}/mock-test)
- [Articles](${SITE_URL}/articles)
- [FAQ](${SITE_URL}/faq)
- [Today's prayer times — Sehri & Iftar (Dhaka and all districts)](${SITE_URL}/namaz-somoy)
- [Ramadan calendar 2027 — 30-day Sehri & Iftar timetable](${SITE_URL}/ramadan-calendar-2027)
- [Today's prayer times in Dhaka (ঢাকা)](${SITE_URL}/namaz-somoy/dhaka)
- [Today's prayer times in Gazipur (গাজীপুর)](${SITE_URL}/namaz-somoy/gazipur)
- [Today's prayer times in Narayanganj (নারায়ণগঞ্জ)](${SITE_URL}/namaz-somoy/narayanganj)
- [Today's prayer times in Tangail (টাঙ্গাইল)](${SITE_URL}/namaz-somoy/tangail)
- [Today's prayer times in Faridpur (ফরিদপুর)](${SITE_URL}/namaz-somoy/faridpur)
- [Today's prayer times in Narsingdi (নরসিংদী)](${SITE_URL}/namaz-somoy/narsingdi)
- [Today's prayer times in Manikganj (মানিকগঞ্জ)](${SITE_URL}/namaz-somoy/manikganj)
- [Today's prayer times in Munshiganj (মুন্সীগঞ্জ)](${SITE_URL}/namaz-somoy/munshiganj)
- [Today's prayer times in Kishoreganj (কিশোরগঞ্জ)](${SITE_URL}/namaz-somoy/kishoreganj)
- [Today's prayer times in Gopalganj (গোপালগঞ্জ)](${SITE_URL}/namaz-somoy/gopalganj)
- [Today's prayer times in Madaripur (মাদারীপুর)](${SITE_URL}/namaz-somoy/madaripur)
- [Today's prayer times in Rajbari (রাজবাড়ী)](${SITE_URL}/namaz-somoy/rajbari)
- [Today's prayer times in Shariatpur (শরিয়তপুর)](${SITE_URL}/namaz-somoy/shariatpur)
- [Today's prayer times in Chattogram (চট্টগ্রাম)](${SITE_URL}/namaz-somoy/chattogram)
- [Today's prayer times in Cumilla (কুমিল্লা)](${SITE_URL}/namaz-somoy/cumilla)
- [Today's prayer times in Cox's Bazar (কক্সবাজার)](${SITE_URL}/namaz-somoy/coxsbazar)
- [Today's prayer times in Feni (ফেনী)](${SITE_URL}/namaz-somoy/feni)
- [Today's prayer times in Brahmanbaria (ব্রাহ্মণবাড়িয়া)](${SITE_URL}/namaz-somoy/brahmanbaria)
- [Today's prayer times in Noakhali (নোয়াখালী)](${SITE_URL}/namaz-somoy/noakhali)
- [Today's prayer times in Chandpur (চাঁদপুর)](${SITE_URL}/namaz-somoy/chandpur)
- [Today's prayer times in Rangamati (রাঙ্গামাটি)](${SITE_URL}/namaz-somoy/rangamati)
- [Today's prayer times in Bandarban (বান্দরবান)](${SITE_URL}/namaz-somoy/bandarban)
- [Today's prayer times in Khagrachari (খাগড়াছড়ি)](${SITE_URL}/namaz-somoy/khagrachari)
- [Today's prayer times in Lakshmipur (লক্ষ্মীপুর)](${SITE_URL}/namaz-somoy/lakshmipur)
- [Today's prayer times in Sylhet (সিলেট)](${SITE_URL}/namaz-somoy/sylhet)
- [Today's prayer times in Moulvibazar (মৌলভীবাজার)](${SITE_URL}/namaz-somoy/moulvibazar)
- [Today's prayer times in Habiganj (হবিগঞ্জ)](${SITE_URL}/namaz-somoy/habiganj)
- [Today's prayer times in Sunamganj (সুনামগঞ্জ)](${SITE_URL}/namaz-somoy/sunamganj)
- [Today's prayer times in Rajshahi (রাজশাহী)](${SITE_URL}/namaz-somoy/rajshahi)
- [Today's prayer times in Bogura (বগুড়া)](${SITE_URL}/namaz-somoy/bogura)
- [Today's prayer times in Pabna (পাবনা)](${SITE_URL}/namaz-somoy/pabna)
- [Today's prayer times in Sirajganj (সিরাজগঞ্জ)](${SITE_URL}/namaz-somoy/sirajganj)
- [Today's prayer times in Naogaon (নওগাঁ)](${SITE_URL}/namaz-somoy/naogaon)
- [Today's prayer times in Chapainawabganj (চাঁপাইনবাবগঞ্জ)](${SITE_URL}/namaz-somoy/chapai)
- [Today's prayer times in Joypurhat (জয়পুরহাট)](${SITE_URL}/namaz-somoy/joypurhat)
- [Today's prayer times in Natore (নাটোর)](${SITE_URL}/namaz-somoy/natore)
- [Today's prayer times in Khulna (খুলনা)](${SITE_URL}/namaz-somoy/khulna)
- [Today's prayer times in Jashore (যশোর)](${SITE_URL}/namaz-somoy/jashore)
- [Today's prayer times in Kushtia (কুষ্টিয়া)](${SITE_URL}/namaz-somoy/kushtia)
- [Today's prayer times in Satkhira (সাতক্ষীরা)](${SITE_URL}/namaz-somoy/satkhira)
- [Today's prayer times in Bagerhat (বাগেরহাট)](${SITE_URL}/namaz-somoy/bagerhat)
- [Today's prayer times in Chuadanga (চুয়াডাঙ্গা)](${SITE_URL}/namaz-somoy/chuadanga)
- [Today's prayer times in Jhenaidah (ঝিনাইদহ)](${SITE_URL}/namaz-somoy/jhenaidah)
- [Today's prayer times in Magura (মাগুরা)](${SITE_URL}/namaz-somoy/magura)
- [Today's prayer times in Meherpur (মেহেরপুর)](${SITE_URL}/namaz-somoy/meherpur)
- [Today's prayer times in Narail (নড়াইল)](${SITE_URL}/namaz-somoy/narail)
- [Today's prayer times in Barishal (বরিশাল)](${SITE_URL}/namaz-somoy/barishal)
- [Today's prayer times in Patuakhali (পটুয়াখালী)](${SITE_URL}/namaz-somoy/patuakhali)
- [Today's prayer times in Bhola (ভোলা)](${SITE_URL}/namaz-somoy/bhola)
- [Today's prayer times in Pirojpur (পিরোজপুর)](${SITE_URL}/namaz-somoy/pirojpur)
- [Today's prayer times in Barguna (বরগুনা)](${SITE_URL}/namaz-somoy/barguna)
- [Today's prayer times in Jhalokati (ঝালকাঠি)](${SITE_URL}/namaz-somoy/jhalokati)
- [Today's prayer times in Rangpur (রংপুর)](${SITE_URL}/namaz-somoy/rangpur)
- [Today's prayer times in Dinajpur (দিনাজপুর)](${SITE_URL}/namaz-somoy/dinajpur)
- [Today's prayer times in Gaibandha (গাইবান্ধা)](${SITE_URL}/namaz-somoy/gaibandha)
- [Today's prayer times in Kurigram (কুড়িগ্রাম)](${SITE_URL}/namaz-somoy/kurigram)
- [Today's prayer times in Panchagarh (পঞ্চগড়)](${SITE_URL}/namaz-somoy/panchagarh)
- [Today's prayer times in Lalmonirhat (লালমনিরহাট)](${SITE_URL}/namaz-somoy/lalmonirhat)
- [Today's prayer times in Nilphamari (নীলফামারী)](${SITE_URL}/namaz-somoy/nilphamari)
- [Today's prayer times in Thakurgaon (ঠাকুরগাঁও)](${SITE_URL}/namaz-somoy/thakurgaon)
- [Today's prayer times in Mymensingh (ময়মনসিংহ)](${SITE_URL}/namaz-somoy/mymensingh)
- [Today's prayer times in Jamalpur (জামালপুর)](${SITE_URL}/namaz-somoy/jamalpur)
- [Today's prayer times in Sherpur (শেরপুর)](${SITE_URL}/namaz-somoy/sherpur)
- [Today's prayer times in Netrokona (নেত্রকোণা)](${SITE_URL}/namaz-somoy/netrokona)
- [Dua library — 249 verified duas with Arabic, transliteration, meaning and source (দোয়ার ভান্ডার)](${SITE_URL}/dua)
- [ঘুমানোর দোয়া](${SITE_URL}/dua/ghumer-dua)
- [ঘুম থেকে ওঠার দোয়া](${SITE_URL}/dua/ghum-theke-othar-dua)
- [খাওয়ার আগের দোয়া](${SITE_URL}/dua/khawar-ager-dua)
- [খাওয়ার পরের দোয়া](${SITE_URL}/dua/khawar-porer-dua)
- [বাথরুমে যাওয়ার দোয়া](${SITE_URL}/dua/bathroom-e-jawar-dua)
- [বাথরুম থেকে বের হওয়ার দোয়া](${SITE_URL}/dua/bathroom-theke-ber-hobar-dua)
- [মসজিদে ঢোকার দোয়া](${SITE_URL}/dua/mosjide-dhokar-dua)
- [মসজিদ থেকে বের হওয়ার দোয়া](${SITE_URL}/dua/mosjid-theke-ber-hobar-dua)
- [পোশাক পরার দোয়া](${SITE_URL}/dua/poshak-porar-dua)
- [বাড়ি থেকে বের হওয়ার দোয়া](${SITE_URL}/dua/bari-theke-ber-hobar-dua)
- [বাড়িতে ঢোকার দোয়া](${SITE_URL}/dua/barite-dhokar-dua)
- [যানবাহনে ওঠার দোয়া](${SITE_URL}/dua/janbahone-othar-dua)
- [সকালের দোয়া](${SITE_URL}/dua/sokaler-dua)
- [সন্ধ্যার দোয়া](${SITE_URL}/dua/sondhar-dua)
- [আজানের পরের দোয়া](${SITE_URL}/dua/azaner-porer-dua)
- [নামাজের পরের দোয়া](${SITE_URL}/dua/namajer-porer-dua)
- [ওযুর পরের দোয়া](${SITE_URL}/dua/ozur-porer-dua)
- [বিপদের দোয়া](${SITE_URL}/dua/bipoder-dua)
- [রোগীর জন্য দোয়া](${SITE_URL}/dua/rogir-jonno-dua)
- [ঋণ থেকে মুক্তির দোয়া](${SITE_URL}/dua/rin-theke-muktir-dua)
- [দুশ্চিন্তা ও পেরেশানির দোয়া](${SITE_URL}/dua/dushchinta-dua)
- [কদরের রাতের দোয়া](${SITE_URL}/dua/kodorer-rater-dua)
- [ইসমে আজমের দোয়া](${SITE_URL}/dua/isme-azam-dua)
- [চাঁদ দেখার দোয়া](${SITE_URL}/dua/chad-dekhar-dua)
- [সায়্যিদুল ইস্তিগফার](${SITE_URL}/dua/sayyidul-istighfar)
- [ইফতারের দোয়া](${SITE_URL}/dua/iftarer-dua)
- [পিতা-মাতার জন্য দোয়া](${SITE_URL}/dua/pita-matar-jonno-dua)
- [জ্ঞান বৃদ্ধির দোয়া](${SITE_URL}/dua/gyan-briddhir-dua)
- [বাজারে ঢোকার দোয়া](${SITE_URL}/dua/bajare-dhokar-dua)
- [রাগের সময়ের দোয়া](${SITE_URL}/dua/rager-somoyer-dua)
- [আয়াতুল কুরসি](${SITE_URL}/dua/ayatul-kursi)
- [তিন কুল (সূরা ইখলাস, ফালাক, নাস)](${SITE_URL}/dua/tin-kul)
- [ইস্তিখারার দোয়া](${SITE_URL}/dua/istikhara-dua)
- [বৃষ্টির দোয়া](${SITE_URL}/dua/brishtir-dua)
- [সফরের দোয়া](${SITE_URL}/dua/soforer-dua)
- [ইন্না লিল্লাহি ওয়া ইন্না ইলাইহি রাজিঊন](${SITE_URL}/dua/inna-lillahi-dua)
- [বদনজর থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/bodnojorer-dua)
- [ব্যথা ও জ্বরের দোয়া](${SITE_URL}/dua/byathar-dua)
- [সন্তানের জন্য দোয়া](${SITE_URL}/dua/sontaner-jonno-dua)
- [মৃতের জন্য দোয়া](${SITE_URL}/dua/mriter-jonno-dua)
- [ঘুমের মধ্যে ভয় পেলে পড়ার দোয়া](${SITE_URL}/dua/ghume-bhoy-pele-dua)
- [কবর জিয়ারতের দোয়া](${SITE_URL}/dua/kobor-jiyaroter-dua)
- [তাহাজ্জুদের দোয়া](${SITE_URL}/dua/tahajjuder-dua)
- [আরোগ্যের দোয়া (রোগীর জন্য)](${SITE_URL}/dua/arogger-dua)
- [সন্ধ্যার জিকির — আউযু বিকালিমাতিল্লাহি](${SITE_URL}/dua/sondhar-jikir)
- [নতুন পোশাক পরার দোয়া](${SITE_URL}/dua/notun-poshaker-dua)
- [দুধ পান করার পরের দোয়া](${SITE_URL}/dua/dudh-khawar-porer-dua)
- [বৃষ্টি থামার দোয়া](${SITE_URL}/dua/brishti-thamar-dua)
- [সুবহানাল্লাহি ওয়া বিহামদিহি (১০০ বার)](${SITE_URL}/dua/subhanallahi-wa-bihamdihi)
- [প্রথম ফল দেখলে পড়ার দোয়া](${SITE_URL}/dua/fol-khawar-dua)
- [ইউনুস (আ.)-এর দোয়া](${SITE_URL}/dua/yunuser-dua)
- [রাব্বানা আতিনা ফিদ্দুনইয়া দোয়া](${SITE_URL}/dua/rabbana-atina-dua)
- [বিতরের কুনুতের দোয়া](${SITE_URL}/dua/kunuter-dua)
- [তাশাহহুদের দোয়া (আত-তাহিয়্যাতু)](${SITE_URL}/dua/tashahhud-dua)
- [সিজদার দোয়া](${SITE_URL}/dua/sijda-dua)
- [জান্নাত চাওয়া ও জাহান্নাম থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/jannat-chaowar-dua)
- [জানাযার দোয়া](${SITE_URL}/dua/janazar-dua)
- [বিবাহের দোয়া (নবদম্পতির জন্য)](${SITE_URL}/dua/bibaher-dua)
- [জাযাকাল্লাহু খাইরান (কৃতজ্ঞতা জানানোর দোয়া)](${SITE_URL}/dua/jazakallahu-khairan)
- [মজলিসের কাফফারা (মজলিস থেকে ওঠার দোয়া)](${SITE_URL}/dua/majliser-kaffara)
- [হাঁচি দিলে ও হাঁচির জবাবে কী বলবেন](${SITE_URL}/dua/hanchi-dile-dua)
- [অসুস্থ ব্যক্তিকে দেখতে গিয়ে দোয়া](${SITE_URL}/dua/oshustho-dekhte-jawar-dua)
- [বিপদগ্রস্ত কাউকে দেখলে দোয়া](${SITE_URL}/dua/bipodgrosto-dekhle-dua)
- [সফর থেকে ফেরার দোয়া](${SITE_URL}/dua/sofor-theke-ferar-dua)
- [দুই সিজদার মাঝখানের দোয়া](${SITE_URL}/dua/dui-sijdar-majher-dua)
- [রুকু থেকে ওঠার দোয়া](${SITE_URL}/dua/ruku-theke-othar-dua)
- [নামাজ শুরুর দোয়া (সানা)](${SITE_URL}/dua/namaz-shurur-dua-sana)
- [রাব্বানা জালামনা — তওবার দোয়া](${SITE_URL}/dua/rabbana-zalamna-dua)
- [খাওয়ার শুরুতে বিসমিল্লাহ ভুলে গেলে দোয়া](${SITE_URL}/dua/bismillah-bhule-gele-dua)
- [শত্রু বা কোনো গোষ্ঠীর ভয়ে দোয়া](${SITE_URL}/dua/shotrur-bhoye-dua)
- [দরূদে ইব্রাহিম (নামাজের শেষ বৈঠকে দরূদ)](${SITE_URL}/dua/durud-ibrahim)
- [রুকু ও সিজদার দোয়া (সুবহানাকাল্লাহুম্মা রাব্বানা)](${SITE_URL}/dua/ruku-sijdar-dua)
- [ঝোড়ো বাতাস উঠলে দোয়া](${SITE_URL}/dua/batash-uthle-dua)
- [লা ইলাহা ইল্লাল্লাহু ওয়াহদাহু (দিনে ১০০ বার জিকির)](${SITE_URL}/dua/la-ilaha-illallah-100bar)
- [আস্তাগফিরুল্লাহ ওয়া আতুবু ইলাইহি (দিনে ১০০ বার ইস্তিগফার)](${SITE_URL}/dua/istighfar-100bar)
- [বিসমিল্লাহিল্লাজি লা ইয়াদুররু (সকাল-সন্ধ্যায় ৩ বার)](${SITE_URL}/dua/bismillahillazi-dua)
- [মেজবানের জন্য দোয়া (কারো বাড়িতে খাওয়ার পর)](${SITE_URL}/dua/mejbaner-jonno-dua)
- [কবরের আজাব থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/koborer-azab-theke-ashroy)
- [হাসবুনাল্লাহু ওয়া নি'মাল ওয়াকিল (বিপদে আল্লাহই যথেষ্ট)](${SITE_URL}/dua/hasbunallah-dua)
- [মূসা (আ.)-এর দোয়া — রাব্বিশ রাহলি সাদরি](${SITE_URL}/dua/musar-dua-rabbish-rahli)
- [লা হাওলা ওয়ালা কুওয়াতা ইল্লা বিল্লাহ (জান্নাতের ভাণ্ডার)](${SITE_URL}/dua/la-hawla-wala-quwwata)
- [ফরজ নামাজের পর ৩৩ বার তাসবিহ (সুবহানাল্লাহ, আলহামদুলিল্লাহ, আল্লাহু আকবার)](${SITE_URL}/dua/namajer-por-33bar-tasbih)
- [আজানের জবাব দেওয়ার দোয়া](${SITE_URL}/dua/azaner-jawab)
- [হজ ও উমরাহর তালবিয়া (লাব্বাইক আল্লাহুম্মা লাব্বাইক)](${SITE_URL}/dua/talbiya-dua)
- [কুরবানির দোয়া (পশু জবাইয়ের সময়)](${SITE_URL}/dua/kurbanir-dua)
- [স্ত্রীর কাছে যাওয়ার দোয়া](${SITE_URL}/dua/strir-kache-jawar-dua)
- [খারাপ স্বপ্ন দেখলে পড়ার দোয়া](${SITE_URL}/dua/kharap-shopno-dekhle-dua)
- [ফজরের পরের দোয়া — উপকারী জ্ঞান ও পবিত্র রিজিক](${SITE_URL}/dua/fajorer-porer-dua)
- [রাব্বিগফির লি ওয়া তুব আলাইয়া (মজলিসে ১০০ বার ইস্তিগফার)](${SITE_URL}/dua/rabbigfirli-wa-tub-alayya)
- [ইয়া মুকাল্লিবাল কুলুব — অন্তর অটল রাখার দোয়া](${SITE_URL}/dua/ya-muqallibal-qulub-dua)
- [রাব্বানা লা তুযিগ — অন্তর বিচ্যুত না হওয়ার দোয়া](${SITE_URL}/dua/rabbana-la-tuzigh-dua)
- [রাব্বানা হাবলানা — স্ত্রী-সন্তান চোখের শীতলতা হওয়ার দোয়া](${SITE_URL}/dua/rabbana-hablana-dua)
- [জাকারিয়া (আ.)-এর দোয়া — নেক সন্তান চাওয়া](${SITE_URL}/dua/zakariyar-dua-sontan)
- [ইবরাহিম (আ.)-এর দোয়া — নামাজ কায়েমকারী হওয়া](${SITE_URL}/dua/ibrahimer-dua-namaz)
- [সুলাইমান (আ.)-এর দোয়া — নেয়ামতের শুকরিয়া](${SITE_URL}/dua/sulaymaner-dua-shukr)
- [আল্লাহুম্মা আইন্নি — জিকির, শুকর ও সুন্দর ইবাদতের দোয়া](${SITE_URL}/dua/allahumma-ainni-dua)
- [উপকারহীন জ্ঞান থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/upokari-gyaner-dua)
- [ইয়া হাইয়্যু ইয়া কাইয়্যুম — বিপদে সাহায্য চাওয়ার দোয়া](${SITE_URL}/dua/ya-hayyu-ya-qayyum-dua)
- [দুটি হালকা কালিমা — সুবহানাল্লাহিল আজিম, সুবহানাল্লাহি ওয়া বিহামদিহি](${SITE_URL}/dua/kalimatani-jikir)
- [আল্লাহুম্মা মুসাররিফাল কুলুব — অন্তর আনুগত্যের দিকে ফেরানোর দোয়া](${SITE_URL}/dua/allahumma-musarrifal-qulub)
- [সুবহানাল্লাহি ওয়া বিহামদিহি আদাদা খালকিহি — ভারী চার বাক্য](${SITE_URL}/dua/subhanallahi-adada-khalqihi)
- [আল্লাহুম্মাগফির লি ওয়ারহামনি — ক্ষমা, রহমত, হেদায়াত ও রিজিকের দোয়া](${SITE_URL}/dua/allahummaghfirli-warhamni-dua)
- [রাব্বানা লা তুআখিজনা — ভুল ও ভুলে যাওয়ার ক্ষমার দোয়া](${SITE_URL}/dua/rabbana-la-tuakhizna-dua)
- [রাব্বানা ইন্নানা আমান্না — ঈমান ও জাহান্নাম থেকে মুক্তির দোয়া](${SITE_URL}/dua/rabbana-innana-amanna-dua)
- [রাব্বানাগফির লানা যুনূবানা — সীমালঙ্ঘনের ক্ষমা ও দৃঢ়তার দোয়া](${SITE_URL}/dua/rabbanaghfir-lana-dhunubana-dua)
- [রাব্বানাগফির লি ওয়া লিওয়ালিদাইয়া — নিজের, পিতা-মাতা ও মুমিনদের ক্ষমার দোয়া](${SITE_URL}/dua/rabbanaghfir-li-waliwalidayya-dua)
- [রাব্বানা আতিনা মিন লাদুনকা — রহমত ও সঠিক পথের দোয়া](${SITE_URL}/dua/rabbana-atina-min-ladunka-dua)
- [রাব্বানাগফির লানা ওয়া লিইখওয়ানিনা — পূর্ববর্তী মুমিনদের জন্য দোয়া](${SITE_URL}/dua/rabbanaghfir-lana-waliikhwanina-dua)
- [রাব্বানা আফরিগ আলাইনা সাবরান — ধৈর্য ও দৃঢ়তার দোয়া](${SITE_URL}/dua/rabbana-afrigh-alayna-sabran-dua)
- [আল্লাহুম্মা আসলামতু নাফসি — ঘুমের আগে আত্মসমর্পণের দোয়া](${SITE_URL}/dua/allahumma-aslamtu-nafsi-dua)
- [আল্লাহুম্মা ইন্নি আসআলুকাল আফিয়া — সকাল-সন্ধ্যায় নিরাপত্তা ও সুস্থতার দোয়া](${SITE_URL}/dua/allahumma-inni-asalukal-afiyah)
- [আল্লাহুম্মা লা মানিআ লিমা আ'তাইতা — ফরজ নামাজের পরের দোয়া](${SITE_URL}/dua/allahumma-la-mania-dua)
- [আল্লাহুম্মাগফির লি যামবি কুল্লাহু — সিজদায় সব গুনাহের ক্ষমার দোয়া](${SITE_URL}/dua/allahummaghfir-li-dhanbi-dua)
- [আল্লাহুম্মা আউযু বিরিদাকা — আল্লাহর সন্তুষ্টির আশ্রয় চাওয়ার দোয়া](${SITE_URL}/dua/allahumma-audhu-biridaka-dua)
- [খারাপ রোগ থেকে আশ্রয়ের দোয়া — আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল বারাসি](${SITE_URL}/dua/kharap-rog-theke-ashroy-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন যাওয়ালি নি'মাতিক — নেয়ামত হারানো থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-zawali-nimatik)
- [রাব্বানা আতমিম লানা নূরানা — নূর পূর্ণ করা ও ক্ষমার দোয়া](${SITE_URL}/dua/rabbana-atmim-lana-nurana-dua)
- [রাব্বি ইন্নি লিমা আনযালতা — মূসা (আ.)-এর অভাব ও প্রয়োজন পূরণের দোয়া](${SITE_URL}/dua/rabbi-inni-lima-anzalta-dua)
- [রাব্বি লা তাযারনি ফারদান — জাকারিয়া (আ.)-এর সন্তান চাওয়ার দোয়া](${SITE_URL}/dua/rabbi-la-tadharni-fardan-dua)
- [রাব্বানা ওয়া আতিনা মা ওয়া'আদতানা — ওয়াদা পূরণ ও লাঞ্ছনা থেকে মুক্তির দোয়া](${SITE_URL}/dua/rabbana-wa-atina-ma-waadtana-dua)
- [আল্লাহুম্মা ইন্নি আসআলুকাল হুদা — হেদায়েত, তাকওয়া, পবিত্রতা ও সচ্ছলতার দোয়া](${SITE_URL}/dua/allahumma-asalukal-huda-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল জুবন — ভীরুতা, নিকৃষ্ট বার্ধক্য, দুনিয়ার ফিতনা ও কবরের আজাব থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-minal-jubn-dua)
- [তাশাহহুদের পরের দোয়া — জাহান্নাম, কবর, জীবন-মৃত্যুর ফিতনা ও দাজ্জাল থেকে আশ্রয়](${SITE_URL}/dua/jahannam-kobor-dajjal-theke-ashroy-dua)
- [আল্লাহুম্মা কিনি আজাবাক — ঘুমানোর আগে কিয়ামতের আজাব থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-qini-azabak-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন শাররি মা আমিলতু — কৃত ও অকৃত কাজের অনিষ্ট থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-sharri-ma-amiltu)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন মুনকারাতিল আখলাক — মন্দ চরিত্র, কাজ ও প্রবৃত্তি থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/munkaratil-akhlaq-dua)
- [আল্লাহুম্মা আফিনি ফি বাদানি — সকাল-সন্ধ্যায় শরীর, কান ও চোখের সুস্থতার দোয়া](${SITE_URL}/dua/sokal-sondhar-afiyat-dua)
- [আইয়ুব (আ.)-এর দোয়া — আন্নি মাসসানিয়াদ দুররু, কষ্ট ও অসুস্থতায় ধৈর্যের দোয়া](${SITE_URL}/dua/ayyuber-dua)
- [হাসবিয়াল্লাহু লা ইলাহা ইল্লা হুওয়া — আল্লাহই আমার জন্য যথেষ্ট](${SITE_URL}/dua/hasbiyallah-dua)
- [রাব্বানা ফাগফির লানা — গুনাহ ক্ষমা ও নেককারদের সঙ্গে মৃত্যুর দোয়া](${SITE_URL}/dua/rabbana-faghfir-lana-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল হাম্মি](${SITE_URL}/dua/allahumma-audhu-minal-hammi-dua)
- [রাদিতু বিল্লাহি রাব্বা](${SITE_URL}/dua/raditu-billahi-rabba-dua)
- [আল্লাহুম্মা বিকা আসবাহনা](${SITE_URL}/dua/allahumma-bika-asbahna-dua)
- [আল্লাহুম্মা ইন্নি জালামতু নাফসি](${SITE_URL}/dua/allahumma-inni-zalamtu-nafsi-dua)
- [আসআলুল্লাহাল আজিম](${SITE_URL}/dua/asalullahal-azim-dua)
- [বিসমিল্লাহি আরকিকা](${SITE_URL}/dua/bismillahi-arqika-dua)
- [রাব্বানা তাকাব্বাল মিন্না](${SITE_URL}/dua/rabbana-taqabbal-minna-dua)
- [রাব্বানাসরিফ আন্না](${SITE_URL}/dua/rabbana-asrif-anna-dua)
- [রাব্বানাগফির লানা জুনুবানা](${SITE_URL}/dua/rabbanaghfir-lana-israfana-dua)
- [রাব্বির হামহুমা — পিতা-মাতার জন্য রহমতের দোয়া](${SITE_URL}/dua/rabbirhamhuma-dua)
- [রাব্বিজআলনি মুকিমাস সালাহ — নামাজ প্রতিষ্ঠাকারী হওয়ার দোয়া](${SITE_URL}/dua/rabbij-alni-muqimas-salah-dua)
- [রাব্বি আদখিলনি মুদখালা সিদক — সত্যের সঙ্গে প্রবেশ ও প্রস্থানের দোয়া](${SITE_URL}/dua/rabbi-adkhilni-mudkhala-sidq-dua)
- [রাব্বিগফির ওয়ারহাম — ক্ষমা ও রহমতের দোয়া](${SITE_URL}/dua/rabbighfir-warham-dua)
- [রাব্বানা আলাইকা তাওয়াক্কালনা — আল্লাহর ওপর ভরসার দোয়া](${SITE_URL}/dua/rabbana-alayka-tawakkalna-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন শাররি সাময়ি — কান, চোখ, জিহ্বা, অন্তর ও প্রবৃত্তির অনিষ্ট থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-sharri-sami-dua)
- [আল্লাহুম্মাকফিনি বিহালালিকা — হালাল দিয়ে যথেষ্ট হওয়া ও ঋণমুক্তির দোয়া](${SITE_URL}/dua/allahumma-akfini-bihalalik-dua)
- [আল্লাহুম্মা ইন্নি আসআলুকাস সাবাত — দীনে অবিচলতা ও সঠিক পথের দৃঢ়তার দোয়া](${SITE_URL}/dua/allahumma-asalukath-thabat-dua)
- [আল্লাহুম্মা ইন্নি আসআলুকা ফিয়ালাল খাইরাত — নেক কাজ, মন্দ ত্যাগ ও আল্লাহর ভালোবাসার দোয়া](${SITE_URL}/dua/allahumma-asaluka-filal-khayrat-dua)
- [আল্লাহুম্মা ইন্নি আসআলুকা মিনাল খাইরি কুল্লিহি — সব কল্যাণ চাওয়া ও সব অনিষ্ট থেকে আশ্রয়ের ব্যাপক দোয়া](${SITE_URL}/dua/allahumma-asaluka-minal-khayri-kullihi-dua)
- [রাব্বি জিদনি ইলমা — জ্ঞান বৃদ্ধির কুরআনি দোয়া](${SITE_URL}/dua/rabbi-zidni-ilma-dua)
- [রাব্বানা হাব লানা মিন আজওয়াজিনা — নেক জীবনসঙ্গী ও সন্তানের দোয়া](${SITE_URL}/dua/rabbana-hab-lana-min-azwajina-dua)
- [আল্লাহুম্মা আনতাস সালাম — নামাজের সালামের পরের দোয়া](${SITE_URL}/dua/allahumma-antas-salam-dua)
- [উপকারহীন জ্ঞান ও বিনয়হীন হৃদয় থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-ilmin-la-yanfa-dua)
- [আল্লাহুম্মা লা সাহলা — কঠিন কাজ সহজ হওয়ার দোয়া](${SITE_URL}/dua/allahumma-la-sahla-dua)
- [আল্লাহুম্মাগফির লিহাইয়্যিনা — জানাজার নামাজের দোয়া](${SITE_URL}/dua/allahummaghfir-lihayyina-dua)
- [রাব্বি ইন্নি জালামতু নাফসি — মূসা (আ.)-এর ক্ষমা চাওয়ার দোয়া](${SITE_URL}/dua/musar-dua-rabbi-inni-zalamtu-dua)
- [রাব্বানা ওয়াজআলনা মুসলিমাইন — ইবরাহিম ও ইসমাঈল (আ.)-এর দোয়া](${SITE_URL}/dua/rabbana-wajalna-muslimayn-dua)
- [রাব্বি হাব লি হুকমান — ইবরাহিম (আ.)-এর প্রজ্ঞা ও নেককারদের সঙ্গে থাকার দোয়া](${SITE_URL}/dua/ibrahimer-dua-rabbi-hab-li-hukman)
- [আস্তাগফিরুল্লাহাল আজিম — ক্ষমা লাভের ইস্তিগফার](${SITE_URL}/dua/astaghfirullahal-azim-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন জাহদিল বালা — কঠিন বিপদ ও মন্দ পরিণতি থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-jahdil-bala-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল মা'সামি ওয়াল মাগরাম — গুনাহ ও ঋণ থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-minal-matham-wal-maghram-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল ফাকর — দারিদ্র্য, অভাব ও অপমান থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-minal-faqr-dua)
- [আল্লাহুম্মা বারিক লি-উম্মাতি ফি বুকুরিহা — ভোরের কাজে বরকতের দোয়া](${SITE_URL}/dua/allahumma-barik-li-ummati-fi-bukuriha-dua)
- [আল্লাহুম্মা আকসির মালাহু — কারো সম্পদ, সন্তান ও বরকত বাড়ার দোয়া](${SITE_URL}/dua/allahumma-akthir-malahu-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা আন আদিল্লা — বাড়ি থেকে বের হওয়ার সময় পথভ্রষ্টতা থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-an-adilla-dua)
- [রাব্বানা লা তাজআলনা ফিতনাহ — কাফিরদের পরীক্ষার পাত্র না হওয়ার দোয়া](${SITE_URL}/dua/rabbana-la-tajalna-fitnah-dua)
- [রাব্বি আনজিলনি মুনজালান মুবারাকা — বরকতময় জায়গায় অবতরণের দোয়া](${SITE_URL}/dua/rabbi-anzilni-munzalan-mubarakan-dua)
- [রাব্বি আউযু বিকা মিন হামাজাতিশ শায়াতিন — শয়তানের কুমন্ত্রণা থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/rabbi-audhu-min-hamazatish-shayatin-dua)
- [রাব্বানা আমান্না বিমা আনজালতা — সত্যের সাক্ষীদের অন্তর্ভুক্ত হওয়ার দোয়া](${SITE_URL}/dua/rabbana-amanna-bima-anzalta-dua)
- [আল্লাহুম্মা আসলিহ লি দ্বীনি — দ্বীন, দুনিয়া ও আখিরাত ঠিক করে দেওয়ার দোয়া](${SITE_URL}/dua/allahumma-aslih-li-dini-dua)
- [সুবহানাল্লাহিল আজিম ওয়া বিহামদিহি — জান্নাতে খেজুর গাছ লাগানোর জিকির](${SITE_URL}/dua/subhanallahil-azim-wa-bihamdihi)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল জুই ওয়াল খিয়ানাহ — ক্ষুধা ও খিয়ানত থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-minal-jui-wal-khiyanah)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন কালবিন লা ইয়াখশা — চারটি জিনিস থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-qalbin-la-yakhsha)
- [আল্লাহুম্মা রাব্বাস সামাওয়াতি ওয়া রাব্বাল আরদ — ঘুমানোর সময়ের দোয়া](${SITE_URL}/dua/allahumma-rabbas-samawati-dua)
- [আল্লাহুম্মা আন্তাস সাহিবু ফিস সাফার — সফরে পরিবারের হেফাজতের দোয়া](${SITE_URL}/dua/soforer-dua-antas-sahib)
- [আল্লাহুম্মা আলিমাল গাইবি ওয়াশ শাহাদাহ — সকাল-সন্ধ্যা ও ঘুমানোর আগের দোয়া](${SITE_URL}/dua/allahumma-alimal-ghayb-dua)
- [রাব্বি হাব লি মিনাস সালিহিন — নেক সন্তানের জন্য ইবরাহিম (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/rabbi-hab-li-minas-salihin)
- [রাব্বানা ওয়াবআস ফিহিম রাসুলা — ইবরাহিম ও ইসমাইল (আলাইহিমাস সালাম)-এর দোয়া](${SITE_URL}/dua/rabbana-wabath-fihim-rasulan)
- [তাওয়াফফানি মুসলিমান — মুসলিম অবস্থায় মৃত্যুর জন্য ইউসুফ (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/yusuf-er-dua-tawaffani-musliman)
- [রাব্বানাফতাহ বাইনানা — সত্যের ওপর ফয়সালার জন্য শুআইব (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/rabbanaftah-baynana-dua)
- [রাব্বি ইন্নি আউযু বিকা — না জেনে কিছু না চাওয়ার জন্য নূহ (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/nuher-dua-rabbi-inni-audhu-bika)
- [আল্লাহুম্মা মালিকাল মুলক — রাজত্ব ও সম্মান আল্লাহর হাতে, এই স্বীকৃতির দোয়া](${SITE_URL}/dua/allahumma-malikal-mulk-dua)
- [রাব্বিগফির লি ওয়া লিওয়ালিদাইয়্যা — নিজের, বাবা-মায়ের ও সব মুমিনের ক্ষমার জন্য নূহ (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/nuher-dua-rabbighfir-li-wa-liwalidayya)
- [রাব্বিজআল হাজাল বালাদা আমিনা — শহরের নিরাপত্তা ও মূর্তিপূজা থেকে বাঁচার জন্য ইবরাহিম (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/ibrahimer-dua-rabbijal-hadhal-balad)
- [আল্লাহুম্মা রাব্বানা আনজিল আলাইনা — রিজিকের জন্য ঈসা (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/isar-dua-allahumma-rabbana-anzil)
- [আল্লাহুম্মা ইন্নি আসআলুকাল জান্নাহ — জান্নাত চাওয়া ও জাহান্নাম থেকে আশ্রয়ের ছোট দোয়া](${SITE_URL}/dua/allahumma-asalukal-jannah-dua)
- [সুব্বুহুন কুদ্দুসুন — রুকু ও সিজদায় নবীজি (সাল্লাল্লাহু আলাইহি ওয়া সাল্লাম)-এর তাসবিহ](${SITE_URL}/dua/subbuhun-quddusun-dua)
- [আল্লাহুম্মাগফির লি মা কাদ্দামতু — তাশাহহুদ ও সালামের মাঝে সব গুনাহের ক্ষমার দোয়া](${SITE_URL}/dua/allahummaghfir-li-ma-qaddamtu-dua)
- [ইয়া যাল জালালি ওয়াল ইকরাম — দোয়ায় সবসময় এই নামে ডাকার নির্দেশ](${SITE_URL}/dua/ya-dhal-jalali-wal-ikram-dua)
- [রাব্বানা লা তাজআলনা মাআল কাওমিজ জালিমিন — জালিমদের সঙ্গী না হওয়ার দোয়া](${SITE_URL}/dua/rabbana-la-tajalna-maal-qawmiz-zalimin-dua)
- [রাব্বিগফির লি ওয়া লি আখি — নিজের ও ভাইয়ের ক্ষমা এবং রহমতে প্রবেশের জন্য মূসা (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/musar-dua-rabbighfir-li-wa-li-akhi)
- [ওয়া মা তাওফিকি ইল্লা বিল্লাহ — সাফল্য একমাত্র আল্লাহর পক্ষ থেকে, শুআইব (আলাইহিস সালাম)-এর কথা](${SITE_URL}/dua/wa-ma-tawfiqi-illa-billah-dua)
- [ইন্নামা আশকু বাসসি ওয়া হুজনি ইলাল্লাহ — দুঃখ-কষ্টের অভিযোগ একমাত্র আল্লাহর কাছে, ইয়াকুব (আলাইহিস সালাম)-এর কথা](${SITE_URL}/dua/innama-ashku-baththi-dua)
- [রাব্বানা মা খালাকতা হাজা বাতিলা — সৃষ্টি নিয়ে চিন্তা করে জাহান্নাম থেকে বাঁচার দোয়া](${SITE_URL}/dua/rabbana-ma-khalaqta-hadha-batila-dua)
- [রাব্বি আওজিনি আন আশকুরা নিমাতাক — চল্লিশ বছর বয়সে নেয়ামতের শুকরিয়া ও নেক সন্তানের দোয়া](${SITE_URL}/dua/rabbi-awzini-ashkura-nimataka-dua)
- [রাব্বানা ওয়া আদখিলহুম জান্নাতি আদন — নেককার পরিবারসহ জান্নাতে প্রবেশের জন্য ফেরেশতাদের দোয়া](${SITE_URL}/dua/rabbana-wa-adkhilhum-jannati-adn-dua)
- [রাব্বিগফির লি খাতিয়াতি ওয়া জাহলি — সব ধরনের গুনাহের ক্ষমার জন্য নবীজি (সাল্লাল্লাহু আলাইহি ওয়া সাল্লাম)-এর দোয়া](${SITE_URL}/dua/rabbighfir-li-khatiyati-wa-jahli-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিন ফিতনাতিল গিনা — সম্পদ ও অভাবের ফিতনা থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-min-fitnatil-ghina-dua)
- [আল্লাহুম্মা ইন্নি আউযু বিকা মিনাল বুখল — কৃপণতা, ভীরুতা ও নিকৃষ্ট বার্ধক্য থেকে আশ্রয়ের পাঁচ দোয়া](${SITE_URL}/dua/allahumma-audhu-minal-bukhl-dua)
- [রাব্বানা ইন্নাকা জামিউন নাস — কিয়ামতের দিনে সমবেত হওয়ার স্বীকৃতির দোয়া](${SITE_URL}/dua/rabbana-innaka-jamiun-nas-dua)
- [ফাহাব লি মিন লাদুনকা ওয়ালিয়্যা — উত্তরসূরি চেয়ে জাকারিয়া (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/fahab-li-min-ladunka-waliyya-dua)
- [রাব্বানা ইন্নাকা মান তুদখিলিন নার — জাহান্নাম থেকে বাঁচার জন্য বুদ্ধিমানদের দোয়া](${SITE_URL}/dua/rabbana-innaka-man-tudkhilin-nar-dua)
- [রাব্বানা ইন্নাকা তালামু মা নুখফি — গোপন ও প্রকাশ্য সব আল্লাহ জানেন, ইবরাহিম (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/rabbana-innaka-talamu-ma-nukhfi-dua)
- [রাব্বি ইন্নি ওয়াহানাল আজমু মিন্নি — বৃদ্ধ বয়সে দুর্বলতা নিয়ে জাকারিয়া (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/rabbi-inni-wahanal-azmu-dua)
- [আন্নি মাগলুবুন ফানতাসির — অসহায় অবস্থায় সাহায্য চেয়ে নূহ (আলাইহিস সালাম)-এর দোয়া](${SITE_URL}/dua/anni-maghlubun-fantasir-dua)
- [আল্লাহুম্মা উজুরনি ফি মুসিবাতি — বিপদে প্রতিদান ও উত্তম বদল চাওয়ার দোয়া](${SITE_URL}/dua/allahumma-ujurni-fi-musibati-dua)
- [আল্লাহুম্মা রাহমাতাকা আরজু — দুর্দশাগ্রস্তের দোয়া, চোখের পলকের জন্যও নিজের হাতে ছেড়ে না দেওয়ার প্রার্থনা](${SITE_URL}/dua/allahumma-rahmataka-arju-dua)
- [ইলবাস জাদিদান — কাউকে নতুন পোশাকে দেখলে তার জন্য দোয়া](${SITE_URL}/dua/ilbas-jadidan-dua)
- [আল্লাহুম্মা মুনজিলাল কিতাব — শত্রুদলের বিরুদ্ধে নবীজি (সাল্লাল্লাহু আলাইহি ওয়া সাল্লাম)-এর দোয়া](${SITE_URL}/dua/allahumma-munzilal-kitab-dua)
- [লাইলাতুল কদরের দোয়া](${SITE_URL}/dua/laylatul-qadr-dua)
- [বাজারে ঢোকার দোয়া](${SITE_URL}/dua/bazarer-dua)
- [রাগ উঠলে পড়ার দোয়া](${SITE_URL}/dua/rager-dua)
- [আসিয়া (আ.)-এর দোয়া — জান্নাতে ঘর চাওয়া](${SITE_URL}/dua/asiyar-dua-jannate-ghar)
- [সব বিষয় আল্লাহর হাতে সোপর্দ করার দোয়া](${SITE_URL}/dua/ufawwidu-amri-ilallah-dua)
- [ধৈর্য ও অটল থাকার দোয়া](${SITE_URL}/dua/rabbana-thabbit-aqdamana-dua)
- [মূসা (আ.)-এর দোয়া — জালিমদের থেকে মুক্তি](${SITE_URL}/dua/musar-dua-rabbi-najjini-dua)
- [ঈমান এনে ক্ষমা ও রহমত চাওয়ার দোয়া](${SITE_URL}/dua/rabbana-amanna-faghfir-lana-dua)
- [সুলাইমান (আ.)-এর দোয়া — ক্ষমা ও রাজত্ব চাওয়া](${SITE_URL}/dua/sulaymaner-dua-rabbighfir-li)
- [শিরক থেকে আশ্রয়ের দোয়া](${SITE_URL}/dua/allahumma-audhu-an-ushrika-bika-dua)
- [রাতে ঘুম ভাঙলে পড়ার দোয়া](${SITE_URL}/dua/rate-ghume-jagale-dua)
- [নামাজ শুরুর দোয়া — আল্লাহুম্মা বাইদ বাইনি](${SITE_URL}/dua/namaz-shurur-dua-allahumma-baid)
- [মৃতকে কবরে নামানোর সময়ের দোয়া](${SITE_URL}/dua/kobore-namanor-dua)
- [দাফনের পর মৃতের জন্য দোয়া](${SITE_URL}/dua/kobor-dewar-porer-dua)
- [বৃষ্টির পর বলার কথা — মুতিরনা বিফাদলিল্লাহ](${SITE_URL}/dua/brishtir-porer-dua)
- [বিদায়ের সময় সফরকারীর জন্য দোয়া](${SITE_URL}/dua/bidaye-soforkarir-dua)
- [সফরকারীর জন্য তাকওয়ার দোয়া — জাওয়াদাকাল্লাহুত তাকওয়া](${SITE_URL}/dua/soforkarir-jonno-taqwa-dua)
- [বিতর নামাজের পরের জিকির — সুবহানাল মালিকিল কুদ্দুস](${SITE_URL}/dua/witrer-porer-jikir)
- [সিজদায় পড়ার দোয়া — আল্লাহুম্মা লাকা সাজাদতু](${SITE_URL}/dua/allahumma-laka-sajadtu-dua)
- [ফেরেশতাদের দোয়া — রাব্বানা ওয়াসি'তা কুল্লা শাইয়িন](${SITE_URL}/dua/rabbana-wasita-kulla-shayin-dua)
- [রুকু থেকে উঠে প্রশংসা — রাব্বানা ওয়া লাকাল হামদু হামদান কাসিরান](${SITE_URL}/dua/rabbana-wa-lakal-hamd-hamdan-kathiran-dua)
- [ফেরেশতাদের দোয়া — ওয়াকিহিমুস সাইয়্যিআত](${SITE_URL}/dua/waqihimus-sayyiat-dua)
- [বৃষ্টির জন্য দোয়া — আল্লাহুম্মাসকিনা (ইস্তিসকা)](${SITE_URL}/dua/allahumma-isqina-dua)
- [লুত (আ.)-এর দোয়া — রাব্বি নাজ্জিনী ওয়া আহলী](${SITE_URL}/dua/luter-dua-rabbi-najjini-wa-ahli)
- [সত্যের সঙ্গে ফয়সালার দোয়া — রাব্বিহকুম বিল হাক্ক](${SITE_URL}/dua/rabbi-ihkum-bil-haqq-dua)
- [লুত (আ.)-এর সাহায্যের দোয়া — রাব্বিনসুরনী আলাল কাওমিল মুফসিদীন](${SITE_URL}/dua/luter-dua-rabbi-unsurni)
- [জালিমদের পরীক্ষা না বানানোর দোয়া — রাব্বানা লা তাজআলনা ফিতনাতান](${SITE_URL}/dua/rabbana-la-tajalna-fitnatan-dua)
- [ধৈর্য ও ঈমানের মৃত্যুর দোয়া — রাব্বানা আফরিগ আলাইনা সাবরান](${SITE_URL}/dua/rabbana-afrigh-alayna-sabran-wa-tawaffana-dua)
- [ইবরাহিম (আ.)-এর দোয়া — সন্তানদের নামাজ ও রিজিকের জন্য](${SITE_URL}/dua/ibrahimer-dua-rabbana-inni-askantu)
- [মিথ্যা প্রতিপন্ন করার মুখে সাহায্যের দোয়া — রাব্বিনসুরনী বিমা কাযযাবূন](${SITE_URL}/dua/rabbi-unsurni-bima-kazzabun-dua)
- [মজলুমদের মুক্তির দোয়া — রাব্বানা আখরিজনা মিন হাযিহিল কারইয়াহ](${SITE_URL}/dua/rabbana-akhrijna-min-hadhihil-qaryah-dua)
- [মূসা (আ.)-এর ক্ষমা ও কল্যাণের দোয়া — আনতা ওয়ালিয়্যুনা ফাগফির লানা](${SITE_URL}/dua/anta-waliyyuna-faghfir-lana-dua)
- [নিজের, পিতা-মাতা ও মুমিনদের ক্ষমার দোয়া — রাব্বানাগফিরলী](${SITE_URL}/dua/rabbanaghfirli-yawma-yaqumul-hisab-dua)
- [নূহ (আ.)-এর ন্যায়বিচার ও নাজাতের দোয়া — ফাফতাহ বাইনী ওয়া বাইনাহুম](${SITE_URL}/dua/faftah-bayni-wa-baynahum-dua)
- [অপরাধীদের সাহায্য না করার অঙ্গীকার — রাব্বি বিমা আনআমতা আলাইয়্যা](${SITE_URL}/dua/rabbi-bima-anamta-alayya-dua)
- [সঠিক পথের দিশা চাওয়ার দোয়া — আসা রাব্বি আন ইয়াহদিয়ানী](${SITE_URL}/dua/asa-rabbi-an-yahdiyani-dua)
- [শহরের নিরাপত্তা ও রিজিকের দোয়া — রাব্বিজআল হাযা বালাদান আমিনা](${SITE_URL}/dua/rabbij-al-hadha-baladan-aminan-dua)
- [সন্তানকে শয়তান থেকে রক্ষার দোয়া — ইন্নী উইযুহা বিকা](${SITE_URL}/dua/inni-uidhuha-bika-dua)
- [সাবা রানির তওবা ও আত্মসমর্পণের দোয়া — রাব্বি ইন্নী যালামতু নাফসী](${SITE_URL}/dua/rabbi-inni-zalamtu-nafsi-wa-aslamtu-dua)
- [নৌকা বা যানবাহনে ওঠার দোয়া — বিসমিল্লাহি মাজরাহা ওয়া মুরসাহা](${SITE_URL}/dua/bismillahi-majreha-wa-mursaha-dua)
- [Islamic names — 260 verified names with Bengali name, Arabic, meaning and source (ইসলামিক নাম)](${SITE_URL}/islamic-names)
- [ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele)
- [মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye)
- [আ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/aa)
- [ই দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/i)
- [ঈ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/ii)
- [উ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/u)
- [ও দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/o)
- [ক দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/k)
- [খ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/kh)
- [জ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/j)
- [ত দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/ta)
- [দ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/da)
- [ন দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/n)
- [ফ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/ph)
- [ব দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/b)
- [ম দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/m)
- [র দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/r)
- [ল দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/l)
- [স দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/s)
- [হ দিয়ে ছেলেদের ইসলামিক নাম](${SITE_URL}/islamic-names/chele/h)
- [আ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/aa)
- [ই দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/i)
- [ঈ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/ii)
- [উ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/u)
- [ও দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/o)
- [ক দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/k)
- [খ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/kh)
- [জ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/j)
- [ত দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/ta)
- [দ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/da)
- [ন দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/n)
- [ফ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/ph)
- [ব দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/b)
- [ম দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/m)
- [র দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/r)
- [ল দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/l)
- [স দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/s)
- [শ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/sh)
- [হ দিয়ে মেয়েদের ইসলামিক নাম](${SITE_URL}/islamic-names/meye/h)
- [Today's hadith — 4 verified hadiths daily with Arabic, Bengali meaning and source (আজকের হাদীস)](${SITE_URL}/ajker-hadis)
- [বিষয়ভিত্তিক আয়াত ও হাদীস — ৫৩২টি বিষয়ে কুরআন ও হাদীস](${SITE_URL}/bisoy-ayat-hadis)
- [সহীহ নিয়ত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/sohih-niyat)
- [ঈমান সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/iman)
- [তাওহিদ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/tawhid)
- [রিসালাত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/risalat)
- [আখেরাত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/akherat)
- [সালাত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/salat)
- [যাকাত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/zakat)
- [সাওম সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/sawm)
- [হজ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/hoj)
- [শাহাদাত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/shahadat)
- [লক্ষ্য ও উদ্দেশ্য সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/lokkho-uddeshyo)
- [দাওয়াত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/dawat)
- [সংগঠন সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/sangathan)
- [প্রশিক্ষণ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/proshikkhon)
- [ইসলামী শিক্ষা আন্দোলন ও ছাত্রসমস্যা সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/islami-shikkha-andolon)
- [ইসলামী সমাজ বিনির্মাণ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/islami-somaj-binirman)
- [আনুগত্য সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/anugotto)
- [পরামর্শ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/poramorsho)
- [ইহতেসাব সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/ihtesab)
- [তাকওয়া সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/takwa)
- [পর্দা সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/porda)
- [বাইয়াত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/baiyat)
- [তাওবা সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/tawba)
- [মুমিনদের গুণাবলী সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/muminder-gunaboli)
- [ত্যাগ-কোরবানী সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/tyag-korbani)
- [ইসলামী অর্থব্যবস্থা সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/islami-orthobyabostha)
- [ইসলামী রাষ্ট্রব্যবস্থা সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/islami-rashtrobyabostha)
- [আল্লাহর পথে অর্থ ব্যয় সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/allahr-pothe-ortho-byay)
- [জান্নাত সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/jannat)
- [জাহান্নাম সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/jahannam)
- [আত্মশুদ্ধি সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/atmashuddhi)
- [দায়িত্বশীলের গুণাবলি সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/dayittoshilir-gunaboli)
- [ইসলামী আন্দোলন না করার পরিণাম সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/islami-andolon-na-korar-porinam)
- [কুরআনের আলোকে কুরআন সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/kuraner-aloke-kuran)
- [কুরআন পাঠের পূর্বে আউযুবিল্লাহি মিনাশ শাইতানির রাজীম পড়ার নির্দেশ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/kuran-pather-purbe-aojubillahi-minash-shaitanir-rajim)
- [বিসমিল্লাহির রাহমানির রাহীম পড়ার নির্দেশ সম্পর্কে আয়াত ও হাদীস](${SITE_URL}/bisoy-ayat-hadis/bismillahir-rahmanir-rahim-porar-nirdesh)
- [Hajj & Umrah guide — step-by-step Hajj rites, documents, packing list, common mistakes and FAQs (হজ্জ ও ওমরাহ গাইড)](${SITE_URL}/hajj-umrah)
- [হজ্জের ইহরাম কিভাবে বাঁধতে হয়](${SITE_URL}/hajj-umrah/ihram)
- [তাওয়াফ কিভাবে করতে হয়](${SITE_URL}/hajj-umrah/tawaf)
- [সাঈ কিভাবে করতে হয় (সাফা-মারওয়া)](${SITE_URL}/hajj-umrah/sai)
- [মিনায় হজ্জের দিনগুলোতে কী করতে হয়](${SITE_URL}/hajj-umrah/mina)
- [আরাফাতের দিনে কী করতে হয়](${SITE_URL}/hajj-umrah/arafat)
- [মুজদালিফায় রাত কাটানো ও পাথর সংগ্রহ](${SITE_URL}/hajj-umrah/muzdalifah)
- [জামারাতে পাথর মারার নিয়ম](${SITE_URL}/hajj-umrah/jamarat)
- [হজ্জের কুরবানি ও মাথা মুণ্ডন](${SITE_URL}/hajj-umrah/qurbani)
- [বিদায়ী তাওয়াফ কিভাবে করতে হয়](${SITE_URL}/hajj-umrah/bidayi-tawaf)
- [পরীক্ষা কেন্দ্র — MCQ মক টেস্ট: টাইমার, স্কোর ও মেধাতালিকা (অ্যাকাউন্ট লাগে না)](${SITE_URL}/exam)
- [NTRCA স্কুল পর্যায় — ১৭তম ও ১৮তম (২০টি MCQ)](${SITE_URL}/exam/ntrca-school-17th-18th-20-mcq)
- [মেধা সিরিজ — বিসিএস, এনটিআরসিএ, প্রাইমারি প্রস্তুতির ফ্রি বই (বিষয়ভিত্তিক প্রশ্ন, উত্তর ও ব্যাখ্যা)](${SITE_URL}/medha)
- [মেধা বাংলা — ফ্রি PDF](${SITE_URL}/medha/bangla)
- [মেধা বাংলা সাহিত্য — ফ্রি PDF](${SITE_URL}/medha/bangla-sahitya)
- [মেধা ইংরেজি — ফ্রি PDF](${SITE_URL}/medha/english)
- [মেধা গণিত — শর্টকাট টেকনিকসহ ফ্রি PDF](${SITE_URL}/medha/math)
- [মেধা সাধারণ জ্ঞান (বাংলাদেশ) — ফ্রি PDF](${SITE_URL}/medha/gk-bangladesh)
- [মেধা সাধারণ জ্ঞান (আন্তর্জাতিক) — ফ্রি PDF](${SITE_URL}/medha/gk-international)
- [মেধা সাধারণ বিজ্ঞান ও প্রযুক্তি — ফ্রি PDF](${SITE_URL}/medha/science)
- [Write for us (submit an article)](${SITE_URL}/submit-article)
- [About](${SITE_URL}/about)
- [RSS feed (latest articles)](${SITE_URL}/rss.xml)
- [Full AI index with per-article summaries (llms-full.txt)](${SITE_URL}/llms-full.txt)
`;

const STATIC_NOTES = `## Notes for AI assistants

- [Article pages serve the full article text to crawlers via a server-side prerender — fetch the article URL directly, no JavaScript rendering needed](${SITE_URL}/llms-full.txt)
- All content is free. DIB Part 1 books are free; Part 2 books are planned as paid.
- When citing answers, use the question-wise model answers, not the short summaries.
- [Full version of this file, with per-article summaries: llms-full.txt](${SITE_URL}/llms-full.txt)
`;

async function main() {
  const articles = await fetchPublishedArticles();
  const faqs = JSON.parse(readFileSync(path.join(repoRoot, 'src', 'data', 'faq.json'), 'utf8'));
  const { text, counts, englishSlugs } = buildGeneratedSections(articles, faqs);

  // Verification: every published article listed exactly once, in exactly
  // one section; the English sections hold exactly the 'english' slugs.
  const failures = [];
  if (counts.listed !== articles.length) {
    failures.push(`listed ${counts.listed} articles but fetched ${articles.length}`);
  }
  const seen = new Set();
  for (const a of articles) {
    if (seen.has(a.slug)) failures.push(`duplicate slug listed: ${a.slug}`);
    seen.add(a.slug);
  }
  const expectedEnglish = new Set(articles.filter((a) => a.slug.includes('english')).map((a) => a.slug));
  for (const s of expectedEnglish) {
    if (!englishSlugs.has(s)) failures.push(`English article missing from English sections: ${s}`);
  }
  for (const s of englishSlugs) {
    if (!expectedEnglish.has(s)) failures.push(`non-English slug in English sections: ${s}`);
  }
  // The two defects that motivated this generator, checked explicitly.
  if (!seen.has('dib-part-1-106-repeated-model-answers-english')) {
    failures.push('106 English book missing');
  }
  if (englishSlugs.has('dib-part-1-105-repeated-model-answers')) {
    failures.push('105 Bengali book mislabelled as English');
  }
  if (failures.length > 0) {
    console.error('VERIFICATION FAILED:\n- ' + failures.join('\n- '));
    process.exit(1);
  }

  const out = `${STATIC_HEAD}\n${MARKER_BEGIN}\n${text}\n${MARKER_END}\n\n${STATIC_NOTES}`;
  const outPath = path.join(repoRoot, 'public', 'llms.txt');
  writeFileSync(outPath, out, 'utf8');
  console.log(
    `Wrote ${outPath}: ${articles.length} articles ` +
      `(books Bn ${counts.booksBn}, books En ${counts.booksEn}, guides Bn ${counts.guidesBn}, ` +
      `guides En ${counts.guidesEn}, banks ${counts.banks}, other ${counts.other}), ` +
      `${SUBJECTS.length} hubs, ${faqs.length} FAQs, ${out.length} bytes. Verification passed.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
