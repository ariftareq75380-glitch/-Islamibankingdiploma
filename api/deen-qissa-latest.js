/**
 * Vercel Serverless Function: latest long video of the Deen Qissa
 * YouTube channel, for the homepage highlight banner.
 *
 * WHY SERVER-SIDE: youtube.com/feeds/videos.xml sends no CORS headers,
 * so the browser cannot fetch it directly. This route fetches the RSS
 * feed server-side and returns small JSON; the banner swaps its
 * thumbnail / title / link to the newest upload automatically.
 *
 * Shorts are SKIPPED (their RSS alternate link is /shorts/<id>) so the
 * banner always shows the latest full story video, not a teaser.
 *
 * CACHE: CDN s-maxage=1800 + stale-while-revalidate — YouTube is hit at
 * most ~twice an hour no matter the traffic. On any failure the route
 * still returns 200 with the old-woman fallback video, so the banner
 * never breaks.
 *
 * Function count: this is the 5th api/ function (og, rss, sitemap,
 * gold-price, this) — well under the Vercel Hobby limit of 12.
 * Plain JavaScript, no dependencies (same as the other api/ routes).
 */

const CHANNEL_ID = 'UCftfIWPVggDNfLmNEsXrmfQ';
const RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const FETCH_TIMEOUT_MS = 8000;

const FALLBACK = {
  videoId: 'gpfRNCLhPxg',
  title: 'প্রতিদিন কাঁটা দিতেন তবুও নবীজি গেলেন খোঁজ নিতে',
  url: 'https://youtu.be/gpfRNCLhPxg',
  thumbnail: '/images/thumbs/deen-qissa-youtube-channel.jpg',
  published: null,
  fallback: true,
};

function decodeXml(s) {
  return String(s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function firstMatch(text, regex) {
  const m = text.match(regex);
  return m ? m[1] : null;
}

/** Parse the RSS feed, return the newest non-Short entry or null. */
function parseLatestLongVideo(xml) {
  const entries = String(xml || '').split('<entry>').slice(1);
  for (const entry of entries) {
    const videoId = firstMatch(entry, /<yt:videoId>([\w-]+)<\/yt:videoId>/);
    const link = firstMatch(entry, /<link rel="alternate" href="([^"]+)"/);
    if (!videoId || !link) continue;
    if (link.includes('/shorts/')) continue; // teaser Short — skip
    const title = decodeXml(firstMatch(entry, /<title>([^<]*)<\/title>/));
    if (!title) continue;
    return {
      videoId,
      title,
      url: `https://youtu.be/${videoId}`,
      // maxresdefault is 1280x720 when present; the banner <img>
      // falls back to hqdefault on error.
      thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
      published: firstMatch(entry, /<published>([^<]*)<\/published>/),
      fallback: false,
    };
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=1800, stale-while-revalidate=86400',
  );
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const rssRes = await fetch(RSS_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Islamibankingdiploma/1.0)' },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!rssRes.ok) throw new Error(`RSS HTTP ${rssRes.status}`);
    const latest = parseLatestLongVideo(await rssRes.text());
    res.status(200).json(latest || FALLBACK);
  } catch (err) {
    // Short cache on failure so a YouTube outage retries sooner,
    // but the banner still gets the fallback video.
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    res.status(200).json(FALLBACK);
  }
}
