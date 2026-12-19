# Performance rules — why pages kept loading slowly, and the guard

Root causes (Dec 2026, repeated reports):
1. Deep links rendered the homepage first, then the real page — heavy
   homepage chunks competed on slow mobile. Fix: direct-render map in
   App.tsx initial activeTab (every static route renders itself first).
2. Supabase client (217 KB) was statically imported by App.tsx and
   services/storage.ts, so every visitor downloaded it before first
   paint even on pages that never query. Fix 20 Dec 2026: lazy dynamic
   import on first data/auth use. Initial JS 868 KB -> 638 KB raw.
3. Frequent deploys + stale phone cache: old chunk URLs 404 after a
   deploy, page stuck on spinner. Fix: time-based chunk-reload guard.

Preventive system (do not remove):
- `npm run build` runs postbuild `scripts/check-perf-budget.mjs`:
  fails if initial JS > 720 KB raw / 230 KB gzip, if vendor-supabase
  is preloaded, if a static route leaves the direct-render map, or if
  a static supabase import returns to App.tsx/storage.ts.
- After every push: `node scripts/check-live.mjs` — key routes 200,
  <3s, no supabase preload.
- New page/route? Add it to the direct-render map AND lazy-load it.
- New heavy library? Dynamic-import it; never static-import in App.
