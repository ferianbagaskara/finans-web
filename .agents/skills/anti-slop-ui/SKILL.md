---
name: anti-slop-ui
description: Enforces Finerra Soft Modern Consumer anti-slop craft, Tailwind v4 tokens, dark-ink contrast, Recharts v3 chart restraint, and clean Radix Dialog overlays. Use whenever creating, editing, or reviewing React components, CSS, charts, drawers, or UI copy. Do NOT use for src/engine/, src/storage/, or unit tests.
---

# Anti-Slop UI Skill (Finerra — Archetype 1)

## 1. Pre-Write Rules
1. **90 / 8 / 2 Color Budget:**
   - Canvas `#F6F7F9`; cards pure `#FFFFFF` with `1px solid #E6E8EC`.
   - Never flood full cards with pastel tints (`bg-blue-50`, `bg-emerald-50`, `bg-yellow-50`, `bg-amber-50`).
   - Sunny Marigold (`#F5B82E`) is strictly for primary CTA buttons (`+ Update balances`, `+ Add purchase`, modal confirm)—never nav tabs, headers, or borders.
2. **High-Contrast Dark Ink:**
   - Any label inside `#38BDF8` (Full Liquid), `#34D399` (Semi-Liquid), `#FDE047` (Non-Liquid), or `#F5B82E` (CTA) MUST use `#111111` text—never white text.
3. **Typography & Alignment:**
   - Apply `tabular-nums lining-nums` to every Rupiah figure, percentage, date, and count. Never use monospace.
   - Right-align all numeric table columns and footer totals.
   - Use concise sentence case (`Total wealth`, `Monthly burn trend`, `Active self-debt items`).
4. **Recharts v3 Discipline:**
   - Always place `<ResponsiveContainer width="100%" height="100%">` inside a div with an explicit height class (`h-[240px]` / `h-[280px]`).
   - Line charts: crisp `2px` flat strokes, `dot={false}` (active dot only on hover), subtle horizontal `#ECEEF2` gridlines only, NO vertical gridlines, NO `<linearGradient>` area fills.
   - Bar charts: rounded top corners (`radius={[6, 6, 0, 0]}`), crisp `#111111` value labels, zero clutter.
   - Custom tooltip: pure `#FFFFFF` card, `1px solid #E6E8EC`, `rounded-xl`, `tabular-nums`.
5. **Radix Dialog Overlays (`@radix-ui/react-dialog`):**
   - Overlay backdrop: `bg-black/25` (subtle, no heavy blur slop).
   - Drawer/modal surface: pure `#FFFFFF`, `1px solid #E6E8EC`, crisp focus rings (`focus-visible:outline-2 focus-visible:outline-[#1F2937]`), zero `shadow-xl` bloat.
6. **Banned Slop & Jargon:**
   - Zero emojis, mascots, cartoon illustrations, gradients, or motivational copy.
   - Never output `amortize`, `amortization`, `net worth`, `Liquidity journey`, `Best month`, `Total amortized`, `Archived`, or `web app`.

## 2. Post-Edit Audit
Scan every UI diff before finishing for:
- `shadow-md`, `shadow-lg`, `shadow-xl`, `bg-gradient-`, or `<linearGradient>`
- `text-white` on `#38BDF8`, `#34D399`, `#FDE047`, or `#F5B82E`
- Missing `tabular-nums` on numbers/dates
- `<ResponsiveContainer>` missing an explicit-height parent container
- Broken mobile overflow below `768px`
