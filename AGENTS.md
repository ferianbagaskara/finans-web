---
description: Core engineering guardrails, Archetype 1 stack constraints, approved community skills, and verification rules for Finerra (finerra).
---

# Finerra — Agent Operating Rules

## 1. Source of Truth & Precedence
Before writing code, consult:
- `docs/PRD.md` — functional requirements, exact 4-tab scope, and domain math.
- `docs/DESIGN.md` — Soft Modern Consumer colors, typography, radii, and anti-slop bans.
- `docs/PROGRESS.md` — active phase, completed items, and next step.
- **Precedence:** Project specs (`docs/PRD.md`, `docs/DESIGN.md`, `AGENTS.md`, and custom `.agents/skills/{anti-slop-ui,antigravity-orchestrator,finerra-domain-math}`) override third-party community skills whenever rules conflict. Ignore Next.js/SSR/backend/locale-auto-detection guidance from external skills.

## 2. Approved Third-Party Skills (MIT Only)
Keep `.agents/skills/` lean—install only these targeted MIT-licensed community skills (review each `SKILL.md` and any bundled scripts before committing; never install full overlapping packs):
- `vercel-labs/agent-skills` → `web-design-guidelines`: Accessibility (`aria-label`, `:focus-visible`, keyboard handling, touch targets, `prefers-reduced-motion`). Defer to `docs/PRD.md` on `en-US` / `id-ID` locale-matched formatting.
- `vercel-labs/agent-skills` → `vercel-react-best-practices`: Client-side React 19 re-render discipline (especially `BulkUpdateDrawer`), render-time derivation, and bundle hygiene. Ignore SSR/Next.js/RSC sections.
- `rekryt/skill-tailwind`: Tailwind CSS v4 implementation layer (`@theme`, CSS-first config, v3-to-v4 migration traps). Defer visual tokens strictly to `docs/DESIGN.md`.
- `addyosmani/agent-skills` → `test-driven-development`: Red-green-refactor discipline for pure math (`src/engine/`) and storage/conflict guard logic (`src/storage/`).
- `addyosmani/agent-skills` → `debugging-and-error-recovery`: Structured root-cause triage (*reproduce → localize → reduce → fix → guard*) when builds or tests fail.

## 3. Hard Invariants (Never Violate)
1. **Zero Network Traffic:** Never add `fetch()`, analytics, remote fonts, CDNs, or backend SDKs. Enforce CSP `connect-src 'none'` via `<meta http-equiv="Content-Security-Policy">` in `index.html`.
2. **GitHub Pages Subpath Config:** Repository name is `finerra` (deployed to `https://ferianbagaskara.github.io/finerra/`). Always configure `base: '/finerra/'` in `vite.config.ts` and matching `/finerra/` `start_url`/`scope` in `vite-plugin-pwa`.
3. **Archetype 1 Stack Rules:**
   - **Tailwind CSS v4 only:** Configure via `@tailwindcss/vite` and `@theme` in `src/styles/index.css`. Never create `tailwind.config.js`, `postcss.config.js`, or install Tailwind v3 plugins.
   - **Recharts v3+:** Pin `recharts` `^3.0.0`. Always wrap `ResponsiveContainer` inside a parent with an explicit pixel height (`h-[240px]`, `h-[280px]`) to prevent zero-height collapse.
   - **Radix Dialog Primitives:** Build `BulkUpdateDrawer`, account/purchase CRUD modals, and confirmation dialogs on `@radix-ui/react-dialog`—never hand-roll focus traps or backdrop scroll locks.
4. **Permissive Commercial-Safe Licenses Only:** Keep `"private": true` and `"license": "UNLICENSED"` in `package.json` (All Rights Reserved). Only install packages under `MIT`, `Apache-2.0`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, or `SIL OFL 1.1`. Never add `GPL`, `AGPL`, `LGPL`, `SSPL`, or non-commercial dependencies.
5. **Terminology Guardrail:** Never write `amortize`, `amortization`, `amortisasi`, `Total net worth`, `Liquidity journey`, `Best month`, `Total amortized`, `Archived accounts`, `Option B Bridge`, or a `web app` header badge anywhere in UI copy or labels.
6. **Pure Math Separation:** All date, wealth carryover, MoM `%`, and self-debt payoff formulas MUST live in `src/engine/` with zero React/DOM imports and full Vitest coverage.
7. **Timezone-Proof Dates:** Never use `new Date("YYYY-MM-DD")` or `toISOString().slice(0, 10)` for local calendar logic. Always use `src/engine/dates.ts`.
8. **Strict Schema Compatibility:** Persist `finance-data.json` with `schemaVersion: 1` validated by `zod`. Preserve unknown fields gracefully on read/write.
9. **Anti-Slop UI Compliance:** Activate `.agents/skills/anti-slop-ui/SKILL.md` for every edit in `src/components/` or `src/pages/`. Enforce `#111111` ink on bright fills (`#38BDF8`, `#34D399`, `#FDE047`, `#F5B82E`).

## 4. Mandatory Verification Loop
Before marking any task complete, all three commands must pass with zero errors:
```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # vite build
```

## 5. Workflow Hygiene
- Follow `.agents/skills/antigravity-orchestrator/SKILL.md` for milestone planning and clean handoffs.
- Update `docs/PROGRESS.md` at the end of each completed milestone and keep it under 80 lines.
