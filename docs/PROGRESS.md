# Finerra — Build Progress

**Repository:** `ferianbagaskara/finerra` (`https://ferianbagaskara.github.io/finerra/`)
**Current Phase:** Phase 16 — Erra Design System UI/UX Alignment (Complete)
**Stack:** Archetype 1 (React 19 + TS + Vite 6 + Tailwind v4 + Zustand + Recharts v3 + Radix Dialog + Zod + idb-keyval + Vitest)
**License:** All Rights Reserved (`UNLICENSED`, commercial-safe permissive deps only)
**Last Updated:** 2026-12-26

## Milestones
- [x] **Phase 1: Scaffold & Pure Math Engine**
  - [ ] Install & review approved MIT community skills into `.agents/skills/` (`web-design-guidelines`, `vercel-react-best-practices`, `skill-tailwind`, `test-driven-development`, `debugging-and-error-recovery`)
  - [x] Initialize Vite 6 + React 19 + TS (strict) + `@tailwindcss/vite` (`base: '/finerra/'`) + Vitest
  - [x] Install `zustand`, `zod`, `idb-keyval`, `recharts@^3`, `@radix-ui/react-dialog`, `@fontsource/plus-jakarta-sans`, `lucide-react`, `vite-plugin-pwa`
  - [x] Implement `src/engine/types.ts` & `src/engine/dates.ts` (EOM & leap-year clamping) + unit tests
  - [x] Implement `src/engine/schema.ts` (`schemaVersion: 1` Zod schema + `createEmptyFinanceData()` factory)
  - [x] Implement `src/engine/wealth.ts` (tier totals, carryover, MoM `%`, 30-day maturity highlight) + unit tests
  - [x] Implement `src/engine/selfDebt.ts` (unrounded daily/monthly burn sum, remaining months, `paid_off` / `closed_early`, Insights burn & active-item count trends) + unit tests
- [x] **Phase 2: Client-Side File Lifecycle & Store**
  - [x] Implement `src/storage/fileSystem.ts` (File System Access API + `idb-keyval` handle persistence)
  - [x] Implement `src/storage/fallback.ts` (`IndexedDB` working copy + JSON import/export + `beforeunload`)
  - [x] Implement `src/storage/conflictGuard.ts` (jitter-free `meta.revision`/`updatedAt` check + focus refresh)
  - [x] Implement `src/storage/csvExport.ts` (Snapshots CSV & Self-Debt CSV)
  - [x] Wire `src/store/useFinerraStore.ts`
- [x] **Phase 3: Brand, Shell & 4 Core Menus**
  - [x] Wire existing `src/components/Logo.tsx`, `public/favicon.svg`, and Tailwind v4 `@theme` tokens (`src/styles/index.css`)
  - [x] Build `AppShell` (desktop floating pill dock, mobile bottom nav, privacy blur `Shift+H`, file status, `ConflictBanner`, `Toast`)
  - [x] Build `Overview` tab (3 KPIs, single-line `Total wealth` Recharts v3 chart, top-3 `Accounts by liquidity` + hidden count + `View all →`, top-3 `Self-debt` by monthly burn + remaining months + hidden count + `View all →`)
  - [x] Build `Wealth` tab (4 KPIs, bright `Liquidity allocation` bar w/ `#111111` labels, 3 tier tables w/ `Updated` date + maturity pill)
  - [x] Build `Self-Debt` tab (4 KPIs w/ Monthly & Daily Burn, filter pills, 7-column ledger table + mobile card rows)
  - [x] Build `Insights` tab (`6M`/`1Y`/`ALL`, 3 KPIs, 4-line `Wealth journey`, standalone `Monthly wealth growth`, separate `Monthly burn trend` & `Active self-debt items` charts)
- [x] **Phase 4: Radix Drawers/Modals, Shortcuts, PWA & Release**
  - [x] Build `BulkUpdateDrawer` on `@radix-ui/react-dialog` (auto-select, `Enter` next, `Ctrl/Cmd+Enter` save, live delta footer)
  - [x] Build Account CRUD, inline snapshot editor, Self-Debt CRUD (`closed_early` & reopen), and `DataExportsModal` on `@radix-ui/react-dialog` (2-step 5s delete confirm)
  - [x] Wire global keyboard shortcuts (`1`–`4`, `U`, `N`, `Shift+H`, `Esc`) without hijacking text inputs
  - [x] Configure `vite-plugin-pwa` (`start_url`/`scope`: `/finerra/`), strict `<meta>` CSP (`connect-src 'none'`), and verify `.github/workflows/deploy.yml`
- [x] **Phase 5: Document-First Connection Gate & Empty States**
  - [x] Removed in-app sample-data preview/loader; added `createEmptyFinanceData()` factory in `src/engine/schema.ts` (test fixtures strictly in `*.test.ts`)
  - [x] Persisted file-handle metadata, drag-and-drop handle/file extraction, and user-facing Zod/JSON error formatting in `src/storage/fileSystem.ts`
  - [x] Refactored `src/store/useFinerraStore.ts` to gate startup on `isDocumentOpen` with `recentFile`, `continueWithRecentFile()`, `openDroppedFile()`, `createNewFile()`, and `closeActiveDocument()`
  - [x] Rebuilt `src/components/ConnectionGate.tsx` (minimal `[Logo] Finerra` header, conditional `Recent` reconnect panel, two-column dropzone + create grid, single Marigold CTA rule, strict lock footer)
  - [x] Added calm empty states across Overview, Wealth, Self-Debt, and Insights charts (plus 1-month single-dot handling and `Close / Switch file` in `DataExportsModal`)
  - [x] Added dynamic `createExampleFinanceData()` (`src/engine/exampleData.ts` + tests) with client-side test-drive JSON download link and footer in `ConnectionGate.tsx`
  - [x] Updated `docs/PRD.md` Section 4 and unit tests across engine, storage, and store
- [x] **Phase 6: Pre-Release Simplification, Optimization & Security Audit**
  - [x] Moved `PRD.md`, `DESIGN.md`, and `PROGRESS.md` into `docs/` and updated references in `AGENTS.md`, `README.md`, and `.agents/`
  - [x] Pruned unused internal exports across `src/engine/` and `src/storage/`
  - [x] Lazy-loaded workspace shell, 4 tabs, and Radix drawers/modals in `src/App.tsx`; split vendor chunks via `manualChunks` in `vite.config.ts` (entry `61.27 kB`, zero `> 500 kB` warnings)
  - [x] Generated raster PWA PNG icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`) and wired into `index.html` & `vite.config.ts`
  - [x] Upgraded `zod` to `^4.6.7` (`npm audit --omit=dev`: 0 vulnerabilities), added 10 MB file-size cap + prototype-pollution stripping + numeric bounds in `schema.ts`, hardened CSP, and added CSV formula-injection protection + tests
- [x] **Phase 7: Light / Dark Mode & UX Polish**
  - [x] Added `+ Add account` Marigold CTA, per-tier `+ Add` triggers, `BulkUpdateDrawer` quick-add sync, and `Self-Debt` header block
  - [x] Added `src/lib/theme.ts`, `src/store/useThemeStore.ts`, `ThemeToggleButton`, and pre-mount `initTheme()` in `src/main.tsx` (`finerra-theme` in `localStorage`, zero inline scripts in `index.html`)
  - [x] Configured Tailwind v4 `@custom-variant dark` and `.dark` semantic token overrides in `src/styles/index.css` keeping `#111111` ink on bright fills
  - [x] Adapted `FinerraLogo`, `ConnectionGate`, `AppShell`, banners, toasts, Radix overlays, and all 5 Recharts v3 charts for Light/Dark contrast
- [x] **Phase 8: EN / ID Language Switching & Locale Formatting**
  - [x] Added zero-dependency typed i18n (`src/i18n/{en,id,index}.ts`), `useLanguageStore`, `LanguageToggleButton`, and pre-mount `initLanguage()` (`finerra-lang` in `localStorage`)
  - [x] Replaced `Easy Finance` with `Financial with Luck` (`en`) / `Ga Bikin Sial Finansial` (`id`); preserved `Overview`, `Wealth`, `Self-Debt`, `Insights`, and `Full-Liquid`, `Semi-Liquid`, `Non-Liquid`
  - [x] Added `en-US` / `id-ID` locale-matched formatting, `formatRemainingMonthsLabel`, and locale-aware IDR input parsing/live formatting across all drawers/modals/pages
  - [x] Updated `AGENTS.md`, `docs/PRD.md`, `README.md`, and added `src/i18n/i18n.test.ts` + extended format/input tests
- [x] **Phase 9: Single-Currency-Per-File & 2-Decimal Precision**
  - [x] Added `src/engine/currency.ts` (8 currencies, `roundTo2`); optional `meta.currency` defaulting to `'IDR'` in `schemaVersion: 1`
  - [x] Updated `selfDebt.ts` to sum unrounded burns and round once to 2 decimals; preserved currency in `conflictGuard.ts` & `useFinerraStore.ts`
  - [x] Added 2-decimal `formatCurrency` & in-progress decimal input helpers; updated CSV exports with `currency` column
  - [x] Added currency selectors in `ConnectionGate` & `DataExportsModal`, width/font polish across KPIs & 7-col table, and synced `README.md` & `docs/PRD.md`
- [x] **Phase 10: File Status Pill, Gear Settings & Quick Save** — Added `FileStatusPill.tsx`, `SettingsPopover.tsx`, `quickSave()`, global `Ctrl+S`/`Cmd+S` shortcut, unit tests, and `README.md` sync.
- [x] **Phase 11: Deployment Blank-Screen Hardening** — Workbox `cleanupOutdatedCaches`/`skipWaiting`/`clientsClaim` + scoped `NavigationRoute`, `recovery.ts`, `ErrorBoundary.tsx`, defensive hydration, `bootNotice`.
- [x] **Phase 12: Scoped Deployment & Startup Recovery Hardening** — Scoped Workbox cache, build ID define, app-only cleanup (`recovery.ts`), `recoverAppCache()` vs 2-step `resetFinerraBrowserData()`, `vite:preloadError` retry cap, preserved incompatible IDB records, handle retention on permission loss, and `public/boot-fallback.js`.
- [x] **Phase 13: Privacy Mode, Sorting & Snapshot Notes** — Hidden charts in Privacy Mode via `PrivacyChartPlaceholder.tsx`, Overview burn caption, pure TS `src/engine/sorting.ts` + `aria-sort` headers, optional `notes?: Record<string, string>` (200-char cap) in `schema.ts`, `BulkUpdateDrawer` notes, Wealth `Note` column, and CSV export.
- [x] **Phase 14: Rebrand to Finerra** — Subpath/PWA/manifest `/finerra/`, Title Case `Finerra` wordmark & copy, `Ga Bikin Sial Finansial` ID catchphrase, zero-legacy `finerra-*` / `finerra-local-db` storage, scoped recovery, and updated docs/tests.
- [x] **Phase 15: All Rights Reserved** — Removed `LICENSE`, set `private: true` / `license: "UNLICENSED"`, updated EN/ID footers (`© 2026 Ferian Bagaskara`), tests, `README.md`, `AGENTS.md`, and `docs/PROGRESS.md`.
- [x] **Phase 16: Erra Design System Alignment** — Shared neutral light/dark tokens (`--color-subtle`, `--color-ink-muted-subtle`, `--color-cta-marigold-hover`), `1200px` container w/ `24px`/`16px` gutters, `82px` desktop header, `50px` pill nav (`40px` items), floating mobile/tablet dock, `40px`/`>=44px` controls, `20px` headings / `30px` KPIs / `14px` body / `12px` metadata, `52px` table rows, `560px` forms, viewport-clamped dropdowns, and updated `docs/DESIGN.md`.

## Verification Snapshot
- `npm run typecheck`: pass (`tsc --noEmit`, 0 errors)
- `npm test`: pass (17 test files, 112 tests passed)
- `npm run build`: pass (`vite build`, 61 PWA precache entries, 1400.95 KiB, entry `index-BEz5ARKT.js` `120.33 kB` / `34.32 kB` gzip)
- Browser & recovery checks: pass (light/dark × 320/390/768/1440px, 0 overflow, 0 errors, 0 external requests, exact `82px` header / `50px` nav / `40px` desktop / `>=44px` touch / `52px+` rows / `560px` modals, fallback IDB persistence & corrupted-copy recovery verified)
