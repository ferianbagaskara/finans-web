# Finerra — Visual Design System (`DESIGN.md`)

## 1. Aesthetic Direction: Soft Modern Consumer (Anti-Slop)
Clean, calm, approachable software craft tailored for Millennials and Gen Z—without corporate banking stiffness or juvenile SaaS clichés.

### Hard Anti-Slop Rules
- **90 / 8 / 2 Color Ratio:** 90% cool neutrals, 8% surgical semantic data color, 2% primary CTA.
- **Forbidden Patterns:**
  - NO pastel-flooded card backgrounds (cards are pure `#FFFFFF`).
  - NO decorative area-chart gradients underneath line charts.
  - NO cartoon illustrations, mascots, or emoji clutter.
  - NO fake greetings ("Hey there!"), motivational quotes, or gamification streaks.
  - NO heavy drop shadows (`shadow-lg`/`shadow-xl`) or glassmorphism blurs.
  - NO white text on bright yellow, bright mint, or bright sky-blue surfaces—always use `#111111` dark ink on bright semantic pills/bars.

## 2. Color Tokens (`@theme`)
| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas** | `--bg-canvas` | `#F6F7F9` | Page background |
| **Surface** | `--bg-surface` | `#FFFFFF` | Cards, drawers, floating pill dock |
| **Border** | `--border-hairline` | `#E6E8EC` | `1px` crisp dividers and card borders |
| **Primary Ink** | `--ink-primary` | `#111111` | Headings, KPI figures, text on bright fills |
| **Brand Spine** | `--ink-slate` | `#1F2937` | Active nav pill fill, logo vertical spine |
| **Muted Ink** | `--ink-muted` | `#6B7280` | Secondary labels, dates, table headers |
| **Primary CTA** | `--cta-marigold` | `#F5B82E` | Primary action pill button (`#111111` text) ONLY |
| **Full Liquid (Fill)** | `--tier-full` | `#38BDF8` | Allocation bar, dots, badges (`#111111` text) |
| **Full Liquid (Stroke)** | `--tier-full-line` | `#0284C7` | 2px chart line on white canvas |
| **Semi-Liquid (Fill)** | `--tier-semi` | `#34D399` | Allocation bar, dots, badges (`#111111` text) |
| **Semi-Liquid (Stroke)** | `--tier-semi-line` | `#059669` | 2px chart line on white canvas |
| **Non-Liquid (Fill)** | `--tier-non` | `#FDE047` | Allocation bar, dots, maturity pill (`#111111` text) |
| **Non-Liquid (Stroke)** | `--tier-non-line` | `#CA8A04` | 2px chart line on white canvas |
| **Self-Debt Primary** | `--debt-walnut` | `#8B5A2B` | Progress tracks, dots, burn trend line |
| **Self-Debt Bar** | `--debt-taupe` | `#B08968` | Active items count bars |
| **Delta Positive** | `--delta-up` | `#059669` | Growth text / soft `#DCFCE7` pill with `#065F46` ink |
| **Delta Negative** | `--delta-down` | `#DC2626` | Negative bars & loss deltas |

## 3. Typography & Geometry
- **Font Family:** `'Plus Jakarta Sans', system-ui, sans-serif` (weights `400`, `500`, `600`, `700`).
- **Numbers:** Apply `font-variant-numeric: tabular-nums lining-nums` globally on all currency values, percentages, dates, and table cells. Never use monospace fonts.
- **Scale:**
  - KPI Display: `28px–32px` Bold (`700`), tracking `-0.02em`.
  - Card Title: `15px–16px` SemiBold (`600`).
  - Body / Table Cell: `13px–14px` Regular/Medium (`400`/`500`).
  - Micro Label / Table Header: `11px–12px` Medium (`500`), `#6B7280`.
- **Radii:**
  - Cards: `rounded-3xl` (`24px`) on desktop, `rounded-2xl` (`16px`) on mobile.
  - Floating Nav Dock & Buttons & Filter Pills: `rounded-full`.
  - Inputs & Table Wrappers: `rounded-xl` (`12px`).
  - Progress Bars & Segmented Bar: `rounded-full` (4–6px thin tracks; 36–44px height for `Liquidity allocation` with dark labels inside).

## 4. Brand Mark (`The Liquidity Stack`)
- Standalone SVG icon (`public/favicon.svg`, `src/components/Logo.tsx`, `viewBox="0 0 64 64"`):
  - Dark slate vertical spine (`#1F2937`) with rounded bottom-right foot.
  - Top bar (`#38BDF8`, widest), middle bar (`#34D399`, medium), bottom bar (`#FDE047`, shortest) — each with rounded top-left and bottom-right corners.
- Header lockup: `24px` icon + `8px` gap + bold `Finerra` wordmark (`16px`, tracking `-0.015em`). No sub-badge.

## 5. Responsive Layout Spec
- **Desktop (`>= 1024px`, Priority):** `max-w-[1280px]` centered container, `24px` outer padding, `16px–20px` grid gaps, top floating pill nav dock.
- **Tablet (`768px–1023px`):** 2-column KPI grid, stacked Insights charts, compact top nav.
- **Mobile (`< 768px`):** Single-column stacked cards, fixed bottom tab bar (`Overview`, `Wealth`, `Self-Debt`, `Insights`), top bar shows `[Logo] Finerra` + privacy eye icon + compact `+` CTA, Self-Debt 7-column table transforms into crisp structured item cards.
