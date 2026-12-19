// Post-deploy live check: node scripts/check-live.mjs [baseUrl]
// Verifies key routes return 200 fast and first paint does not preload
// vendor-supabase. Run after every push/deploy.
const base = process.argv[2] || 'https://islamibankingdiploma-4f7m.vercel.app';
const routes = ['/', '/namaz-somoy', '/medha', '/dua', '/exam', '/islamic-names', '/ajker-hadis'];
let bad = 0;
for (const r of routes) {
  const t = Date.now();
  try {
    const res = await fetch(base + r, { redirect: 'follow' });
    const ms = Date.now() - t;
    console.log(r, res.status, ms + 'ms');
    if (res.status !== 200 || ms > 3000) bad++;
    if (r === '/') {
      const html = await res.text();
      if (html.includes('vendor-supabase')) { console.error('FAIL vendor-supabase preloaded'); bad++; }
    }
  } catch (e) { console.error(r, 'ERROR', e.message); bad++; }
}
process.exit(bad ? 1 : 0);
