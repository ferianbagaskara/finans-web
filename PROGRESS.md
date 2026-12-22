# FINANS — Build Progress

**Repository:** `ferianbagaskara/finans-web` (`https://ferianbagaskara.github.io/finans-web/`)
**Current Phase:** Phase 1 — Scaffold & Pure Math Engine
**Stack:** Archetype 1 (React 19 + TS + Vite 6 + Tailwind v4 + Zustand + Recharts v3 + Radix Dialog + Zod + idb-keyval + Vitest)
**License:** MIT (commercial-safe permissive deps only)
**Last Updated:** 2026-12-22

## Milestones
- [ ] **Phase 1: Scaffold & Pure Math Engine**
  - [ ] Install & review approved MIT community skills into `.agents/skills/` (`web-design-guidelines`, `vercel-react-best-practices`, `skill-tailwind`, `test-driven-development`, `debugging-and-error-recovery`)
  - [ ] Initialize Vite 6 + React 19 + TS (strict) + `@tailwindcss/vite` (`base: '/finans-web/'`) + Vitest
  - [ ] Install `zustand`, `zod`, `idb-keyval`, `recharts@^3`, `@radix-ui/react-dialog`, `@fontsource/plus-jakarta-sans`, `lucide-react`, `vite-plugin-pwa`
  - [ ] Implement `src/engine/types.ts` & `src/engine/dates.ts` (EOM & leap-year clamping) + unit tests
  - [ ] Implement `src/engine/schema.ts` (`schemaVersion: 1` Zod schema + realistic IDR sample data generator)
  - [ ] Implement `src/engine/wealth.ts` (tier totals, carryover, MoM `%`, 30-day maturity highlight) + unit tests
  - [ ] Implement `src/engine/selfDebt.ts` (unrounded daily/monthly burn sum, remaining months, `paid_off` / `closed_early`, Insights burn & active-item count trends) + unit tests
- [ ] **Phase 2: Client-Side File Lifecycle & Store**
  - [ ] Implement `src/storage/fileSystem.ts` (File System Access API + `idb-keyval` handle persistence)
  - [ ] Implement `src/storage/fallback.ts` (`IndexedDB` working copy + JSON import/export + `beforeunload`)
  - [ ] Implement `src/storage/conflictGuard.ts` (jitter-free `meta.revision`/`updatedAt` check + focus refresh)
  - [ ] Implement `src/storage/csvExport.ts` (Snapshots CSV & Self-Debt CSV)
  - [ ] Wire `src/store/useFinansStore.ts`
- [ ] **Phase 3: Brand, Shell & 4 Core Menus**
  - [ ] Wire existing `src/components/Logo.tsx`, `public/favicon.svg`, and Tailwind v4 `@theme` tokens (`src/styles/index.css`)
  - [ ] Build `AppShell` (desktop floating pill dock, mobile bottom nav, privacy blur `Shift+H`, file status, `ConflictBanner`, `Toast`)
  - [ ] Build `Overview` tab (3 KPIs, single-line `Total wealth` Recharts v3 chart, top-3 `Accounts by liquidity` + hidden count + `View all →`, top-3 `Self-debt` by monthly burn + remaining months + hidden count + `View all →`)
  - [ ] Build `Wealth` tab (4 KPIs, bright `Liquidity allocation` bar w/ `#111111` labels, 3 tier tables w/ `Updated` date + maturity pill)
  - [ ] Build `Self-Debt` tab (4 KPIs w/ Monthly & Daily Burn, filter pills, 7-column ledger table + mobile card rows)
  - [ ] Build `Insights` tab (`6M`/`1Y`/`ALL`, 3 KPIs, 4-line `Wealth journey`, standalone `Monthly wealth growth`, separate `Monthly burn trend` & `Active self-debt items` charts)
- [ ] **Phase 4: Radix Drawers/Modals, Shortcuts, PWA & Release**
  - [ ] Build `BulkUpdateDrawer` on `@radix-ui/react-dialog` (auto-select, `Enter` next, `Ctrl/Cmd+Enter` save, live delta footer)
  - [ ] Build Account CRUD & Self-Debt CRUD modals on `@radix-ui/react-dialog` (2-step 5s delete confirm, `closed_early` & reopen)
  - [ ] Wire global keyboard shortcuts (`1`–`4`, `U`, `N`, `Shift+H`, `Esc`) without hijacking text inputs
  - [ ] Configure `vite-plugin-pwa` (`start_url`/`scope`: `/finans-web/`), strict `<meta>` CSP (`connect-src 'none'`), and verify `.github/workflows/deploy.yml`

## Verification Snapshot
- `npm run typecheck`: pending
- `npm test`: pending
- `npm run build`: pending
