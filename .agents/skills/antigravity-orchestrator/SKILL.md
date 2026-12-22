---
name: antigravity-orchestrator
description: Maximizes output quality and token efficiency inside Google Antigravity Orchestrator (Planner + Executor) and multi-agent workflows. Use when starting a milestone, drafting implementation plans, or checkpointing progress. Do NOT use for one-line typos or single-file quick fixes.
---

# Antigravity Orchestrator Efficiency Skill

## 1. Planner Handoff Discipline (Prevent Mid-Task Escalations)
Antigravity's Orchestrator runs a read-only Planner followed by a fast Executor. Ambiguous plans trigger expensive mid-task escalations and retry loops. Every plan MUST include:
1. **Exact File List:** Every file to create or edit, with explicit export signatures and TypeScript types.
2. **Explicit Stack Constraints:** Remind the Executor of Archetype 1 specifics relevant to the task (e.g., `@tailwindcss/vite` with `@theme`—no `tailwind.config.js`; `recharts@^3`; `@radix-ui/react-dialog`; `base: '/finans-web/'`).
3. **Concrete Acceptance Criteria:** Exact edge cases to test (e.g., `2028-01-31 + 1m === 2028-02-29`, unrounded daily/monthly burn summation, `MoM === null` when prior month is `0`).
4. **Scoped Verification Command:** Exact command the Executor runs before reporting done (`npx vitest run src/engine/dates.test.ts` or full `npm run typecheck && npm test && npm run build`).

## 2. Quota & Token Guardrails
- **Read Only What Matters:** Start every session by reading `docs/PROGRESS.md` first, then open only files tied to the active phase. Never read `package-lock.json`, `dist/`, or unrelated pages.
- **Types First:** Always lock `src/engine/types.ts` before building `src/storage/` or `src/pages/` so downstream code compiles on the first pass.
- **One Milestone Per Turn:** Execute one phase (or sub-phase) per Orchestrator run, update `docs/PROGRESS.md`, and stop for user review. Remind the user to run `/compact` between phases.
- **If Using Multi-Agent Fan-Out (`/swarm`):** Strictly enforce disjoint ownership—`math-storage-engineer` owns `src/engine/**`, `src/storage/**`, `src/store/**`; `ui-craftsman` owns `src/components/**`, `src/pages/**`, `src/styles/**`. Never touch `package.json` in parallel.
