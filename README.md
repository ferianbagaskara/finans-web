# FINANS

**FINANS** is a 100% client-side, zero-backend, zero-telemetry web application for tracking personal wealth across three liquidity tiers alongside cash-purchase "self-debt" daily payoff tracking in Indonesian Rupiah (IDR).

- **Live App (GitHub Pages):** `https://ferianbagaskara.github.io/finans-web/`
- **Privacy First:** Zero backend, zero cloud database, zero analytics, and strict `connect-src 'none'` CSP. Your data stays in a single portable `finance-data.json` file that you own.
- **License:** [MIT](./LICENSE) (free for personal and commercial use).

## Core Features
- **Overview (`1`):** Total wealth KPI, single-line Total wealth progression, top-3 accounts per liquidity tier, and top-3 active self-debt items by monthly burn (with remaining months).
- **Wealth (`2`):** Strictly wealth-only view with 4 KPI cards, bright high-contrast `Liquidity allocation` bar, and per-tier tables with last-updated dates and 30-day maturity highlights.
- **Self-Debt (`3`):** Daily automatic payoff ledger with Remaining Self-Debt, Active Purchase Value, Monthly Burn, and Daily Burn KPIs, status filters (`Active debt`, `Paid off`, `Closed early`), and a 7-column full-amount table.
- **Insights (`4`):** `6M` / `1Y` / `ALL` wealth journey (4-line), standalone monthly wealth growth bars, plus separate `Monthly burn trend` and `Active self-debt items` charts.
- **Local-First File Storage:** Direct local file read/write via the File System Access API on desktop Chromium (with jitter-free sync conflict guard) and `IndexedDB` + JSON import/export fallback for Safari, Firefox, tablets, and mobile.

## Tech Stack (Archetype 1)
- React 19 + TypeScript (strict) + Vite 6
- Tailwind CSS v4 (`@tailwindcss/vite` + `@theme`)
- Zustand + Zod + `idb-keyval`
- Recharts v3 + `@radix-ui/react-dialog`
- `@fontsource/plus-jakarta-sans` + `lucide-react`
- `vite-plugin-pwa` + Vitest

## Development
```bash
npm install
npm run dev
```

## Verification
```bash
npm run typecheck
npm test
npm run build
```

## Project Documentation
- `PRD.md` — Product requirements, menu layouts, and domain math rules
- `DESIGN.md` — Soft Modern Consumer anti-slop visual system and color tokens
- `AGENTS.md` — Engineering invariants and coding agent guardrails
- `PROGRESS.md` — Milestone tracker
