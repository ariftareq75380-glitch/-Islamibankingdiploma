/**
 * Vercel Serverless Function: dynamic sitemap.xml.
 *
 * The old sitemap was a static file (public/sitemap.xml) that was last
 * updated by hand, so new articles never appeared in it — Google could not
 * discover the most-read books (Code 103/104/105-notes/105-English/
 * 106-repeated). That file is deleted; vercel.json rewrites /sitemap.xml
 * to this function instead.
 *
 * On every request the function reads the published articles from Supabase
 * (same public publishable key as api/og.js — already public, embedded in
 * the live JS bundle) and builds the XML, so an article published from the
 * admin panel shows up in the sitemap immediately, with no redeploy.
 *
 * If Supabase cannot be reached, it falls back to a hardcoded list of the
 * known published articles, so Googlebot always gets a valid sitemap
 * instead of an error or an empty one.
 *
 * Plain JavaScript on purpose: no TypeScript transpilation step is involved
 * in building this function (same as api/og.js).
 */

const SITE_URL = 'https://islamibankingdiploma-4f7m.vercel.app';
const SUPABASE_URL = 'https://cdgkjgjltlrihipnvpxb.supabase.co';
// Public publishable key (already public: embedded in the live JS bundle).
const SUPABASE_KEY = 'sb_publishable_LOWfR5rUGwFsaj68oam1Mw_B2zwlyCF';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
import { getLetterPages } from '../server-data/namesData.js';
import { hajjSteps } from '../server-data/hajjData.js';
import { examMeta } from '../server-data/examData.js';
import { medhaBooks } from '../server-data/medhaData.js';
import { PRAYER_DISTRICTS } from '../server-data/ramadanTimes.js';
// The seed "Article test" article: the app hides it from public lists
// (src/services/storage.ts filters out slug 'article-publish'), so the
// sitemap must not list it either.
const EXCLUDED_SLUGS = new Set(['article-publish']);

// Static (non-article) pages, carried over from the old static sitemap.xml.
const STATIC_URLS = [
  { loc: `${SITE_URL}/`, lastmod: '2026-11-28' },
  { loc: `${SITE_URL}/diploma`, lastmod: '2026-11-28' },
  { loc: `${SITE_URL}/previous-questions`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/pdf-library`, lastmod: '2026-11-26' },
  { loc: `${SITE_URL}/mock-test`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/banking`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/islamic-studies`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/quran-hadith`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/fiqh-fatwa`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/articles`, lastmod: '2026-11-26' },
  { loc: `${SITE_URL}/job-circulars`, lastmod: '2026-11-20' },
  { loc: `${SITE_URL}/faq`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/submit-article`, lastmod: '2026-11-28' },
  { loc: `${SITE_URL}/about`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/contact`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/privacy`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/disclaimer`, lastmod: '2026-10-31' },
  { loc: `${SITE_URL}/zakat-calculator`, lastmod: '2026-11-02' },
  { loc: `${SITE_URL}/namaz-somoy`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/ramadan-calendar-2027`, lastmod: '2026-12-08' },
];


// District prayer-times pages (/namaz-somoy/:district, all 64 districts) —
// built dynamically from server-data/ramadanTimes.js, so a district added to the
// data appears here automatically. lastmod 2026-12-09 = 64-district launch.
const NAMAZ_URLS = PRAYER_DISTRICTS.map((d) => ({
  loc: `${SITE_URL}/namaz-somoy/${d.id}`,
  lastmod: '2026-12-09',
}));

// Dua library (/dua hub + 249 dua pages) — static, lastmod 2026-12-08 (hub + new pages 2027-01-01).
const DUA_URLS = [
  { loc: `${SITE_URL}/dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/ghumer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/ghum-theke-othar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/khawar-ager-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/khawar-porer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/bathroom-e-jawar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/bathroom-theke-ber-hobar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/mosjide-dhokar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/mosjid-theke-ber-hobar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/poshak-porar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/bari-theke-ber-hobar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/barite-dhokar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/janbahone-othar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/sokaler-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/sondhar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/azaner-porer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/namajer-porer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/ozur-porer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/bipoder-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/rogir-jonno-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/rin-theke-muktir-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/dushchinta-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/kodorer-rater-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/isme-azam-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/chad-dekhar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/sayyidul-istighfar`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/iftarer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/pita-matar-jonno-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/gyan-briddhir-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/bajare-dhokar-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/rager-somoyer-dua`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/dua/ayatul-kursi`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/tin-kul`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/istikhara-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/brishtir-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/soforer-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/inna-lillahi-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/bodnojorer-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/byathar-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/sontaner-jonno-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/mriter-jonno-dua`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/dua/ghume-bhoy-pele-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/kobor-jiyaroter-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/tahajjuder-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/arogger-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/sondhar-jikir`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/notun-poshaker-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/dudh-khawar-porer-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/brishti-thamar-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/subhanallahi-wa-bihamdihi`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/fol-khawar-dua`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/dua/yunuser-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/rabbana-atina-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/kunuter-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/tashahhud-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/sijda-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/jannat-chaowar-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/janazar-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/bibaher-dua`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/jazakallahu-khairan`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/majliser-kaffara`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/dua/hanchi-dile-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/oshustho-dekhte-jawar-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/bipodgrosto-dekhle-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/sofor-theke-ferar-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/dui-sijdar-majher-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/ruku-theke-othar-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/namaz-shurur-dua-sana`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/rabbana-zalamna-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/bismillah-bhule-gele-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/shotrur-bhoye-dua`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/dua/durud-ibrahim`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/ruku-sijdar-dua`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/batash-uthle-dua`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/la-ilaha-illallah-100bar`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/istighfar-100bar`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/bismillahillazi-dua`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/mejbaner-jonno-dua`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/koborer-azab-theke-ashroy`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/hasbunallah-dua`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/musar-dua-rabbish-rahli`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/dua/la-hawla-wala-quwwata`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/namajer-por-33bar-tasbih`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/azaner-jawab`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/talbiya-dua`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/kurbanir-dua`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/strir-kache-jawar-dua`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/kharap-shopno-dekhle-dua`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/fajorer-porer-dua`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/rabbigfirli-wa-tub-alayya`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/ya-muqallibal-qulub-dua`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/dua/rabbana-la-tuzigh-dua`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/rabbana-hablana-dua`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/zakariyar-dua-sontan`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/ibrahimer-dua-namaz`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/sulaymaner-dua-shukr`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/allahumma-ainni-dua`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/upokari-gyaner-dua`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/ya-hayyu-ya-qayyum-dua`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/kalimatani-jikir`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/allahumma-musarrifal-qulub`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/dua/subhanallahi-adada-khalqihi`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/allahummaghfirli-warhamni-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbana-la-tuakhizna-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbana-innana-amanna-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbanaghfir-lana-dhunubana-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbanaghfir-li-waliwalidayya-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbana-atina-min-ladunka-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbanaghfir-lana-waliikhwanina-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/rabbana-afrigh-alayna-sabran-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/allahumma-aslamtu-nafsi-dua`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/dua/allahumma-inni-asalukal-afiyah`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/allahumma-la-mania-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/allahummaghfir-li-dhanbi-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-biridaka-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/kharap-rog-theke-ashroy-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-zawali-nimatik`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/rabbana-atmim-lana-nurana-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/rabbi-inni-lima-anzalta-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/rabbi-la-tadharni-fardan-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/rabbana-wa-atina-ma-waadtana-dua`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/dua/allahumma-asalukal-huda-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-minal-jubn-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/jahannam-kobor-dajjal-theke-ashroy-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/allahumma-qini-azabak-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-sharri-ma-amiltu`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/munkaratil-akhlaq-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/sokal-sondhar-afiyat-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/ayyuber-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/hasbiyallah-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/rabbana-faghfir-lana-dua`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-minal-hammi-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/raditu-billahi-rabba-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/allahumma-bika-asbahna-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/allahumma-inni-zalamtu-nafsi-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/asalullahal-azim-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/bismillahi-arqika-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/rabbana-taqabbal-minna-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/rabbana-asrif-anna-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/rabbanaghfir-lana-israfana-dua`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/dua/rabbirhamhuma-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbij-alni-muqimas-salah-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbi-adkhilni-mudkhala-sidq-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbighfir-warham-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbana-alayka-tawakkalna-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-sharri-sami-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-akfini-bihalalik-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-asalukath-thabat-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-asaluka-filal-khayrat-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-asaluka-minal-khayri-kullihi-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbi-zidni-ilma-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbana-hab-lana-min-azwajina-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-antas-salam-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-ilmin-la-yanfa-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-la-sahla-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahummaghfir-lihayyina-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/musar-dua-rabbi-inni-zalamtu-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/rabbana-wajalna-muslimayn-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/ibrahimer-dua-rabbi-hab-li-hukman`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/astaghfirullahal-azim-dua`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-jahdil-bala-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-minal-matham-wal-maghram-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-minal-faqr-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/allahumma-barik-li-ummati-fi-bukuriha-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/allahumma-akthir-malahu-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-an-adilla-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/rabbana-la-tajalna-fitnah-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/rabbi-anzilni-munzalan-mubarakan-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/rabbi-audhu-min-hamazatish-shayatin-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/rabbana-amanna-bima-anzalta-dua`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/dua/allahumma-aslih-li-dini-dua`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/subhanallahil-azim-wa-bihamdihi`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-minal-jui-wal-khiyanah`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-qalbin-la-yakhsha`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/allahumma-rabbas-samawati-dua`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/soforer-dua-antas-sahib`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/allahumma-alimal-ghayb-dua`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/rabbi-hab-li-minas-salihin`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/rabbana-wabath-fihim-rasulan`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/yusuf-er-dua-tawaffani-musliman`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/dua/rabbanaftah-baynana-dua`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/nuher-dua-rabbi-inni-audhu-bika`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/allahumma-malikal-mulk-dua`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/nuher-dua-rabbighfir-li-wa-liwalidayya`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/ibrahimer-dua-rabbijal-hadhal-balad`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/isar-dua-allahumma-rabbana-anzil`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/allahumma-asalukal-jannah-dua`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/subbuhun-quddusun-dua`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/allahummaghfir-li-ma-qaddamtu-dua`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/ya-dhal-jalali-wal-ikram-dua`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/dua/rabbana-la-tajalna-maal-qawmiz-zalimin-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/musar-dua-rabbighfir-li-wa-li-akhi`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/wa-ma-tawfiqi-illa-billah-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/innama-ashku-baththi-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/rabbana-ma-khalaqta-hadha-batila-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/rabbi-awzini-ashkura-nimataka-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/rabbana-wa-adkhilhum-jannati-adn-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/rabbighfir-li-khatiyati-wa-jahli-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-min-fitnatil-ghina-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-minal-bukhl-dua`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/dua/rabbana-innaka-jamiun-nas-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/fahab-li-min-ladunka-waliyya-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/rabbana-innaka-man-tudkhilin-nar-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/rabbana-innaka-talamu-ma-nukhfi-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/rabbi-inni-wahanal-azmu-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/anni-maghlubun-fantasir-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/allahumma-ujurni-fi-musibati-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/allahumma-rahmataka-arju-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/ilbas-jadidan-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/allahumma-munzilal-kitab-dua`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/dua/laylatul-qadr-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/bazarer-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/rager-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/asiyar-dua-jannate-ghar`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/ufawwidu-amri-ilallah-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/rabbana-thabbit-aqdamana-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/musar-dua-rabbi-najjini-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/rabbana-amanna-faghfir-lana-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/sulaymaner-dua-rabbighfir-li`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/allahumma-audhu-an-ushrika-bika-dua`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/dua/rate-ghume-jagale-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/namaz-shurur-dua-allahumma-baid`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/kobore-namanor-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/kobor-dewar-porer-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/brishtir-porer-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/bidaye-soforkarir-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/soforkarir-jonno-taqwa-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/witrer-porer-jikir`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/allahumma-laka-sajadtu-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/rabbana-wasita-kulla-shayin-dua`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/dua/rabbana-wa-lakal-hamd-hamdan-kathiran-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/waqihimus-sayyiat-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/allahumma-isqina-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/luter-dua-rabbi-najjini-wa-ahli`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/rabbi-ihkum-bil-haqq-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/luter-dua-rabbi-unsurni`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/rabbana-la-tajalna-fitnatan-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/rabbana-afrigh-alayna-sabran-wa-tawaffana-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/ibrahimer-dua-rabbana-inni-askantu`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/rabbi-unsurni-bima-kazzabun-dua`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/dua/rabbana-akhrijna-min-hadhihil-qaryah-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/anta-waliyyuna-faghfir-lana-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/rabbanaghfirli-yawma-yaqumul-hisab-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/faftah-bayni-wa-baynahum-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/rabbi-bima-anamta-alayya-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/asa-rabbi-an-yahdiyani-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/rabbij-al-hadha-baladan-aminan-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/inni-uidhuha-bika-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/rabbi-inni-zalamtu-nafsi-wa-aslamtu-dua`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/dua/bismillahi-majreha-wa-mursaha-dua`, lastmod: '2027-01-01' },
];

// Hadith pages (/ajker-hadis + /bisoy-ayat-hadis hub + 19 topic pages) —
// static, lastmod = delivery date (hub + iman updated 2026-12-09: the
// Ibn Majah 65 fabricated narration was removed from iman).
const HADITH_URLS = [
  { loc: `${SITE_URL}/ajker-hadis`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/sohih-niyat`, lastmod: '2026-11-28' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/iman`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/tawhid`, lastmod: '2026-11-30' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/risalat`, lastmod: '2026-12-01' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/akherat`, lastmod: '2026-12-02' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/salat`, lastmod: '2026-12-03' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/zakat`, lastmod: '2026-12-04' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/sawm`, lastmod: '2026-12-05' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/hoj`, lastmod: '2026-12-06' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/shahadat`, lastmod: '2026-12-07' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/lokkho-uddeshyo`, lastmod: '2026-12-08' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/dawat`, lastmod: '2026-12-09' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/sangathan`, lastmod: '2026-12-10' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/proshikkhon`, lastmod: '2026-12-11' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/islami-shikkha-andolon`, lastmod: '2026-12-12' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/islami-somaj-binirman`, lastmod: '2026-12-13' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/anugotto`, lastmod: '2026-12-14' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/poramorsho`, lastmod: '2026-12-15' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/ihtesab`, lastmod: '2026-12-16' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/takwa`, lastmod: '2026-12-17' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/porda`, lastmod: '2026-12-18' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/baiyat`, lastmod: '2026-12-19' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/tawba`, lastmod: '2026-12-20' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/muminder-gunaboli`, lastmod: '2026-12-21' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/tyag-korbani`, lastmod: '2026-12-22' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/islami-orthobyabostha`, lastmod: '2026-12-23' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/islami-rashtrobyabostha`, lastmod: '2026-12-24' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/allahr-pothe-ortho-byay`, lastmod: '2026-12-25' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/jannat`, lastmod: '2026-12-26' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/jahannam`, lastmod: '2026-12-27' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/atmashuddhi`, lastmod: '2026-12-28' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/dayittoshilir-gunaboli`, lastmod: '2026-12-29' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/islami-andolon-na-korar-porinam`, lastmod: '2026-12-30' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/kuraner-aloke-kuran`, lastmod: '2026-12-31' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/kuran-pather-purbe-aojubillahi-minash-shaitanir-rajim`, lastmod: '2027-01-01' },
  { loc: `${SITE_URL}/bisoy-ayat-hadis/bismillahir-rahmanir-rahim-porar-nirdesh`, lastmod: '2027-01-02' },
];

// Islamic names (/islamic-names hub + 2 gender pages + letter pages) —
// built dynamically from server-data/namesData.js, so every daily batch of 10
// new names appears here automatically (new letter pages included).
// lastmod 2026-12-10 = launch date; the daily cron updates it per batch.
const NAMES_URLS = (() => {
  const urls = [{ loc: `${SITE_URL}/islamic-names`, lastmod: '2026-12-31' }];
  for (const gender of ['chele', 'meye']) {
    urls.push({ loc: `${SITE_URL}/islamic-names/${gender}`, lastmod: '2026-12-31' });
  }
  for (const pg of getLetterPages()) {
    urls.push({
      loc: `${SITE_URL}/islamic-names/${pg.gender}/${pg.letterSlug}`,
      lastmod: '2026-12-31',
    });
  }
  return urls;
})();

// Hajj & Umrah guide (/hajj-umrah hub + 9 step pages) — built
// dynamically from server-data/hajjData.js, so a step added to the data appears
// here automatically. lastmod 2026-12-10 = launch date.
const HAJJ_URLS = [
  { loc: `${SITE_URL}/hajj-umrah`, lastmod: '2026-12-10' },
  ...hajjSteps.map((s) => ({ loc: `${SITE_URL}/hajj-umrah/${s.slug}`, lastmod: '2026-12-10' })),
];

// MCQ exam portal (/exam hub + one page per exam) — built dynamically
// from server-data/examData.js, so a new exam added to exams.json
// appears here automatically. lastmod 2026-12-10 = launch date.
const EXAM_URLS = [
  { loc: `${SITE_URL}/exam`, lastmod: '2026-12-10' },
  ...examMeta.map((e) => ({ loc: `${SITE_URL}/exam/${e.slug}`, lastmod: '2026-12-10' })),
];

// Medha series free books (/medha hub + one page per book) — built
// dynamically from server-data/medhaData.js. lastmod = launch date.
const MEDHA_URLS = [
  { loc: `${SITE_URL}/medha`, lastmod: '2026-12-12' },
  ...medhaBooks.map((b) => ({ loc: `${SITE_URL}/medha/${b.slug}`, lastmod: '2026-12-12' })),
];

// Subject hub pages (/subject/101 ... /subject/206) — the same static-page
// treatment as the other routes: weekly, 0.85. They live in the SPA, so
// they are listed here directly (they are not articles and Supabase has
// no rows for them).
const SUBJECT_CODES = ['101', '102', '103', '104', '105', '106', '201', '202', '203', '204', '205', '206'];
const SUBJECT_URLS = SUBJECT_CODES.map((code) => ({
  loc: `${SITE_URL}/subject/${code}`,
  lastmod: '2026-11-30',
}));

// Fallback article list, used only when Supabase cannot be reached.
// Kept in sync with the published articles as of 2026-11-28 (31 articles:
// every published row except the seed 'article-publish' test article).
// Dates are the articles' real published dates from Supabase.
const FALLBACK_ARTICLES = [
  { slug: 'strategic-roadmap-to-ace-dib-examination', lastmod: '2024-03-02' },
  { slug: 'riba-vs-profit-fundamental-distinctions', lastmod: '2024-04-10' },
  { slug: 'dynamics-and-challenges-of-islamic-banking-bangladesh', lastmod: '2024-05-18' },
  { slug: 'mudaraba-definition', lastmod: '2024-06-01' },
  { slug: 'has-nominee-the-rights-to-know-account-holder-s-bank-balance-', lastmod: '2026-10-30' },
  { slug: 'bfiu-circular-26-summary', lastmod: '2026-10-31' },
  { slug: 'bfiu-circular-26', lastmod: '2026-11-01' },
  { slug: 'zakat-nisab', lastmod: '2026-11-16' },
  { slug: 'dib-part-1-code-105-business-communication-model-answers-english', lastmod: '2026-11-18' },
  { slug: 'dib-part-1-code-106-model-answers', lastmod: '2026-11-18' },
  { slug: 'dib-part-1-105-repeated-questions-notes', lastmod: '2026-11-19' },
  { slug: 'dib-part-1-106-repeated-model-answers', lastmod: '2026-11-19' },
  { slug: 'dib-part-1-103-repeated-model-answers', lastmod: '2026-11-19' },
  { slug: 'str-sar-ctr-bangla', lastmod: '2026-11-20' },
  { slug: 'dib-part-1-104-repeated-model-answers', lastmod: '2026-11-20' },
  { slug: 'bfiu-circular-26-master-circular-bangla', lastmod: '2026-11-20' },
  { slug: 'kyc-cdd-edd-bangla', lastmod: '2026-11-20' },
  { slug: 'ml-tf-definitions-stages-bangla', lastmod: '2026-11-21' },
  { slug: 'november-2026-exam-common-analysis-103-104', lastmod: '2026-11-21' },
  { slug: 'tbml-bangla', lastmod: '2026-11-22' },
  { slug: 'e-kyc-bangla', lastmod: '2026-11-23' },
  { slug: 'ntrca-230-nombor-khoshra-bidhimala-viva-30-police-verification', lastmod: '2026-11-24' },
  { slug: 'ntrca-nobom-shikkhok-niyog-porikkha-220-nombor-prostab', lastmod: '2026-11-24' },
  { slug: '75738-shikkhok-pod-ntrca-niyog-biggapti', lastmod: '2026-11-24' },
  { slug: '18th-batch-9842-shuparish-bonchito-shahbagh-abosthan', lastmod: '2026-11-24' },
  { slug: 'risk-compliance-structure-bangla', lastmod: '2026-11-24' },
  { slug: 'mfs-wire-correspondent-bangla', lastmod: '2026-11-25' },
  { slug: 'dib-part-1-106-model-answers-2023-2025', lastmod: '2026-11-26' },
  { slug: '2026-sokol-chakri-porikkhar-proshner-somadhan-eksathe', lastmod: '2026-11-26' },
  { slug: 'ntrca-shikkhok-niyog-porikkha-400-nombor-prostab', lastmod: '2026-11-26' },
  { slug: 'bpsc-junior-instructor-technical-mcq-30-november-2026', lastmod: '2026-11-26' },
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function validLastmod(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/**
 * Fetch the published articles from Supabase. Mirrors the app's own rule
 * (src/services/storage.ts): a row is a draft only when is_published is
 * explicitly false, and slug 'article-publish' is never listed publicly.
 * Returns null on any failure so the caller can fall back.
 */
async function fetchArticles() {
  try {
    const qs = new URLSearchParams();
    qs.set('select', 'data,is_published,updated_at');
    qs.set('limit', '1000');
    const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${qs.toString()}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows)) return null;
    const articles = [];
    for (const row of rows) {
      const slug = row && row.data ? row.data.slug : null;
      if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue;
      if (EXCLUDED_SLUGS.has(slug)) continue;
      if (row.is_published === false) continue;
      articles.push({
        slug,
        lastmod: validLastmod(typeof row.updated_at === 'string' ? row.updated_at.slice(0, 10) : null),
      });
    }
    return articles;
  } catch {
    return null;
  }
}

function renderSitemap(urls) {
  // No <priority> / <changefreq>: Google ignores both, and stale values
  // (a book marked 1.0 forever) mislead more than they help. Only loc +
  // lastmod are emitted.
  const body = urls
    .map((u) => {
      const lastmod = u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${lastmod}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export default async function handler(req, res) {
  const live = await fetchArticles();
  const articles = live && live.length > 0 ? live : FALLBACK_ARTICLES;
  // Newest first, so the freshest books sit at the top of the file.
  const sorted = [...articles].sort((a, b) => {
    const byDate = (b.lastmod || '').localeCompare(a.lastmod || '');
    return byDate !== 0 ? byDate : a.slug.localeCompare(b.slug);
  });

  const seen = new Set();
  const urls = [];
  for (const u of STATIC_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of SUBJECT_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of NAMAZ_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of DUA_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of HADITH_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of NAMES_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of HAJJ_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of EXAM_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const u of MEDHA_URLS) {
    if (seen.has(u.loc)) continue;
    seen.add(u.loc);
    urls.push(u);
  }
  for (const a of sorted) {
    const loc = `${SITE_URL}/diploma/${a.slug}`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    urls.push({ loc, lastmod: a.lastmod });
  }

  const xml = renderSitemap(urls);
  res.status(200);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.send(xml);
}
