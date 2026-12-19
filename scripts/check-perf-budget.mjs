// Perf budget guard (20 Dec 2026). Run after `npm run build`:
//   node scripts/check-perf-budget.mjs
// Fails (exit 1) if the recurring slow-load causes come back:
//  1. Initial JS (index.html script + modulepreload) over budget.
//  2. vendor-supabase preloaded on first paint (must stay lazy).
//  3. A static route missing from App.tsx direct-render map
//     (deep link would flash/render homepage first).
//  4. Static supabase import in App.tsx / storage.ts.
import { readFileSync, statSync, existsSync } from 'fs';
import { gzipSync } from 'zlib';
const fail = [];
const html = readFileSync('dist/index.html', 'utf8');
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(m => m[1]);
let raw = 0, gz = 0;
for (const a of [...new Set(assets)]) {
  const buf = readFileSync('dist' + a);
  raw += buf.length; gz += gzipSync(buf).length;
  console.log(a, Math.round(buf.length/1024) + 'KB');
  if (a.includes('vendor-supabase')) fail.push('vendor-supabase is preloaded — keep Supabase lazy');
}
console.log(`Initial JS: ${Math.round(raw/1024)}KB raw, ${Math.round(gz/1024)}KB gzip`);
const BUDGET_RAW = 720 * 1024, BUDGET_GZ = 230 * 1024;
if (raw > BUDGET_RAW) fail.push(`Initial JS ${Math.round(raw/1024)}KB > budget ${BUDGET_RAW/1024}KB`);
if (gz > BUDGET_GZ) fail.push(`Initial JS gzip ${Math.round(gz/1024)}KB > budget ${BUDGET_GZ/1024}KB`);
const app = readFileSync('src/App.tsx', 'utf8');
const required = ['medha','namaz-somoy','dua','islamic-names','hajj-umrah','ajker-hadis','bisoy-ayat-hadis','exam','zakat-calculator','ramadan-calendar-2027','job-circulars','pdf-library','articles','diploma','subject','faq'];
for (const r of required) if (!app.includes(`'${r}'`) && !app.includes(`${r}:`)) fail.push(`direct-render route missing: ${r}`);
for (const f of ['src/App.tsx','src/services/storage.ts']) {
  const src = readFileSync(f, 'utf8');
  if (/^import \{ supabase \}/m.test(src)) fail.push(`static supabase import in ${f} — use lazy load`);
}
if (fail.length) { console.error('\nPERF BUDGET FAILED:\n- ' + fail.join('\n- ')); process.exit(1); }
console.log('PERF BUDGET OK');
