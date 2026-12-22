/**
 * Vercel Serverless Function: live gold & silver prices (BAJUS rates) for
 * the Zakat & Fitra hub (/zakat-calculator).
 *
 * SOURCE DECISION — 8 Dec 2026 (see
 * ~/workspace/site-improvement/zakat-hub-gold-price-source.md):
 * - PRIMARY: Al-Amin Jewellers gold-price page, a mirror of BAJUS rates:
 *   https://www.alaminjewellers.com/gold-price/
 *   Verified 8 Dec 2026: HTTP 200, clean HTML tables with captions
 *   ("Gold price per gram", "Silver price per gram", per-bhori tables),
 *   figures match the BAJUS 5 Dec 2026 press release exactly
 *   (22K gold ৳17,955/g = ৳2,09,427/bhori; silver 22K ৳290/g).
 *   It is a third-party mirror, NOT BAJUS itself — the response therefore
 *   cites source "BAJUS (via alaminjewellers.com)" and the page must show
 *   "বাজুস (BAJUS) — সংগ্রহ: alaminjewellers.com".
 * - BAJUS direct (bajus.org): Cloudflare 403 — NOT usable, do not retry.
 * - Spot (api.gold-api.com XAU/XAG + open.er-api.com USD→BDT) is fetched
 *   ONLY as a sanity cross-check. Owner's order 22 Dec 2026: the nisab
 *   must be on the BAJUS basis, never the international spot estimate
 *   (spot silver gave nisab ৳92,466 vs BAJUS ৳1,68,399) — so there is
 *   no spot price fallback anymore.
 * - FALLBACK: 503 — the client then uses the admin-set rates in
 *   Supabase `app_settings` (and its last-good BAJUS localStorage copy).
 *
 * SANITY CHECKS (mandatory, doc §5): 22K gold/g within ৳10,000–30,000;
 * 22K silver/g within ৳100–600; per-bhori = per-gram × 11.664 (±1%);
 * BAJUS 22K gold/g within 1.0–1.6× the spot-based 22K figure. Any failure
 * discards the mirror price and moves down the fallback chain.
 *
 * PARSING: by table caption, not loose regex. No new dependencies.
 * Plain JavaScript on purpose (same as api/og.js, api/rss.js).
 */

const MIRROR_URL = 'https://www.alaminjewellers.com/gold-price/';
const SPOT_GOLD_URL = 'https://api.gold-api.com/price/XAU';
const SPOT_SILVER_URL = 'https://api.gold-api.com/price/XAG';
const FX_URL = 'https://open.er-api.com/v6/latest/USD';

const BHORI_TO_GRAM = 11.664;
const GRAMS_PER_TROY_OUNCE = 31.1034768;
const FETCH_TIMEOUT_MS = 8000;

const MIRROR_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() =>
    clearTimeout(timer),
  );
}

function stripTags(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

/**
 * "৳ 17,955" / "2,09,427" → 17955 / 209427. Returns null if not a number.
 * The mirror appends a USD conversion to each cell ("৳ 275$2.20 USD",
 * seen 22 Dec 2026) — take the FIRST (taka) figure and ignore the rest.
 * The old whole-cell regex rejected those cells, silently dropping the
 * BAJUS mirror and falling back to the spot estimate (nisab ৳92,466).
 */
function parseTaka(text) {
  const match = String(text || '').match(/৳?\s*([\d,]+(?:\.\d+)?)/);
  if (!match) return null;
  const n = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Find the <table> whose <caption> contains `captionNeedle` (case-insensitive)
 * and return { k22, k21, k18, traditional } per-unit prices, keyed from the
 * first column ("22 Karat …", "21 Karat …", "18 Karat …", "Traditional …").
 * The price is taken from the SECOND column (the selling price — the third
 * column, where present, is the old-gold buy-back rate and must be ignored).
 */
function parseCaptionTable(html, captionNeedle) {
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  for (const table of tables) {
    const capMatch = table.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i);
    if (!capMatch) continue;
    const caption = stripTags(capMatch[1]).toLowerCase();
    if (!caption.includes(captionNeedle.toLowerCase())) continue;

    const out = {};
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const cells = (row.match(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi) || []).map((c) =>
        stripTags(c),
      );
      if (cells.length < 2) continue;
      const label = cells[0].toLowerCase();
      const price = parseTaka(cells[1]);
      if (price === null) continue;
      if (label.includes('22')) out.k22 = price;
      else if (label.includes('21')) out.k21 = price;
      else if (label.includes('18')) out.k18 = price;
      else if (label.includes('traditional') || label.includes('সনাতন')) out.traditional = price;
    }
    if (out.k22 && out.k21 && out.k18 && out.traditional) return out;
    return null; // caption matched but the table is incomplete — do not guess
  }
  return null;
}

/** "Rate date Tuesday, 8 December 2026" → { iso: "2026-12-08", display }. */
function parseRateDate(html) {
  const idx = html.search(/Rate date/i);
  const windowText = idx >= 0 ? html.slice(idx, idx + 600) : html;
  const isoMatch = windowText.match(/"dateTime"\s*:\s*"(\d{4}-\d{2}-\d{2})"/);
  const weekdayMatch = windowText.match(
    /((?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s*\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/,
  );
  if (isoMatch) {
    return { iso: isoMatch[1], display: weekdayMatch ? weekdayMatch[1] : isoMatch[1] };
  }
  if (weekdayMatch) {
    const d = new Date(weekdayMatch[1]);
    if (!Number.isNaN(d.getTime())) {
      return { iso: d.toISOString().slice(0, 10), display: weekdayMatch[1] };
    }
  }
  return null;
}

function buildRates(perGram, perBhori) {
  const out = {};
  for (const key of ['k22', 'k21', 'k18', 'traditional']) {
    out[key] = { perGram: perGram[key], perBhori: perBhori[key] };
  }
  return out;
}

/**
 * Sanity checks (doc §5). Returns { ok, reason? }. The spot-ratio check
 * is skipped when the spot price could not be fetched.
 */
function sanityCheck(mirror, spotGold22kPerGram) {
  const g22 = mirror.gold.k22.perGram;
  const s22 = mirror.silver.k22.perGram;
  if (!(g22 >= 10000 && g22 <= 30000)) {
    return { ok: false, reason: `gold 22K/g ${g22} outside ৳10,000–30,000` };
  }
  if (!(s22 >= 100 && s22 <= 600)) {
    return { ok: false, reason: `silver 22K/g ${s22} outside ৳100–600` };
  }
  for (const metal of ['gold', 'silver']) {
    for (const key of ['k22', 'k21', 'k18', 'traditional']) {
      const expected = mirror[metal][key].perGram * BHORI_TO_GRAM;
      const actual = mirror[metal][key].perBhori;
      if (Math.abs(actual - expected) / expected > 0.01) {
        return {
          ok: false,
          reason: `${metal} ${key} per-bhori ${actual} != per-gram × 11.664 (${Math.round(expected)})`,
        };
      }
    }
  }
  if (spotGold22kPerGram) {
    const ratio = g22 / spotGold22kPerGram;
    if (!(ratio >= 1.0 && ratio <= 1.6)) {
      return { ok: false, reason: `BAJUS/spot gold ratio ${ratio.toFixed(2)} outside 1.0–1.6` };
    }
    return { ok: true, spotRatio: Number(ratio.toFixed(3)) };
  }
  return { ok: true, spotRatio: null };
}

async function fetchSpot() {
  const [goldRes, silverRes, fxRes] = await Promise.all([
    fetchWithTimeout(SPOT_GOLD_URL, { headers: { Accept: 'application/json' } }),
    fetchWithTimeout(SPOT_SILVER_URL, { headers: { Accept: 'application/json' } }),
    fetchWithTimeout(FX_URL, { headers: { Accept: 'application/json' } }),
  ]);
  if (!goldRes.ok || !silverRes.ok || !fxRes.ok) {
    throw new Error(`spot fetch failed: ${goldRes.status}/${silverRes.status}/${fxRes.status}`);
  }
  const [gold, silver, fx] = await Promise.all([
    goldRes.json(),
    silverRes.json(),
    fxRes.json(),
  ]);
  const usdBdt = fx?.rates?.BDT;
  if (!gold?.price || !silver?.price || !usdBdt) {
    throw new Error('spot payload incomplete');
  }
  return { goldPerOz: Number(gold.price), silverPerOz: Number(silver.price), usdBdt: Number(usdBdt) };
}

export default async function handler(req, res) {
  const fetchedAt = new Date().toISOString();
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=86400');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  // Spot prices are fetched only for the mirror's sanity cross-check.
  // A spot failure must not kill the mirror path — the ratio check is
  // simply skipped then.
  let spot = null;
  try {
    spot = await fetchSpot();
  } catch (err) {
    console.warn('[gold-price] spot fetch failed (mirror path continues):', err?.message);
  }
  const spotGold22k = spot
    ? Math.round(((spot.goldPerOz / GRAMS_PER_TROY_OUNCE) * spot.usdBdt * 22) / 24)
    : null;

  // --- PRIMARY: BAJUS mirror -------------------------------------------------
  try {
    const mirrorRes = await fetchWithTimeout(MIRROR_URL, {
      headers: { Accept: 'text/html', 'User-Agent': MIRROR_UA },
    });
    if (mirrorRes.ok) {
      const html = await mirrorRes.text();
      const goldGram = parseCaptionTable(html, 'Gold price per gram');
      const goldBhori = parseCaptionTable(html, 'Gold price per bhori');
      const silverGram = parseCaptionTable(html, 'Silver price per gram');
      const silverBhori = parseCaptionTable(html, 'Silver price per bhori');
      const rateDate = parseRateDate(html);

      if (goldGram && goldBhori && silverGram && silverBhori && rateDate) {
        const rates = {
          gold: buildRates(goldGram, goldBhori),
          silver: buildRates(silverGram, silverBhori),
        };
        const check = sanityCheck(rates, spotGold22k);
        if (check.ok) {
          return res.status(200).json({
            ok: true,
            priceDate: rateDate.iso,
            priceDateDisplay: rateDate.display,
            fetchedAt,
            source: 'BAJUS (via alaminjewellers.com)',
            sourceBn: 'বাজুস (BAJUS) — সংগ্রহ: alaminjewellers.com',
            basis: 'bajus-retail',
            basisBn: 'বাজুস খুচরা দর',
            gold: rates.gold,
            silver: rates.silver,
            sanityChecked: true,
            spotRatio: check.spotRatio,
          });
        }
        console.warn('[gold-price] mirror sanity check failed:', check.reason);
      } else {
        console.warn('[gold-price] mirror parse incomplete (tables/date missing)');
      }
    } else {
      console.warn('[gold-price] mirror HTTP', mirrorRes.status);
    }
  } catch (err) {
    console.warn('[gold-price] mirror fetch failed:', err?.message);
  }

  // --- FALLBACK: no BAJUS price — client uses admin-set rates ----------------
  // Deliberately NO spot-estimate price here (owner's order 22 Dec 2026):
  // a spot-based nisab understates the BAJUS nisab by ~45%.
  return res.status(503).json({
    ok: false,
    priceDate: null,
    fetchedAt,
    source: 'unavailable',
    basis: 'none',
    error: 'Live gold/silver prices are unavailable right now. Please use the admin-set rates.',
  });
}
