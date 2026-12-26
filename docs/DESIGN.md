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

## 2. Color Tokens (`@theme` — Shared Erra Neutral Palette)
| Role | Token | Light | Dark | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Canvas** | `--color-canvas` | `#F6F7F9` | `#0F1115` | Page background |
| **Surface** | `--color-surface` | `#FFFFFF` | `#171A21` | Cards, drawers, modals |
| **Elevated** | `--color-elevated` | `#FFFFFF` | `#1E222B` | Popovers, floating pill nav dock, inputs |
| **Subtle** | `--color-subtle` | `#EEF0F3` | `#222731` | Table headers, segmented tracks, hover surfaces, bar tracks |
| **Border** | `--color-border-hairline` | `#E6E8EC` | `#2A303C` | `1px` crisp dividers and card borders |
| **Primary Ink** | `--color-ink-primary` | `#111111` | `#F3F4F6` | Headings, KPI figures, body text |
| **Brand Spine** | `--color-ink-slate` | `#1F2937` | `#F3F4F6` | Logo vertical spine, focus ring |
| **Muted Ink** | `--color-ink-muted` | `#6B7280` | `#9CA3AF` | Secondary labels, dates, metadata |
| **Muted on Subtle** | `--color-ink-muted-subtle` | `#626B79` | `#9CA3AF` | Table headers, inactive segmented controls on `--color-subtle` |
| **Active Pill** | `--color-pill-active` | `#1F2937` | `#F3F4F6` | Active nav & segmented pill (`#FFFFFF` / `#111111` ink) |
| **Primary CTA** | `--color-cta-marigold` | `#F5B82E` | `#F5B82E` | Primary action pill button (`#111111` ink) ONLY |
| **CTA Hover** | `--color-cta-marigold-hover` | `#E5A91E` | `#F7C44A` | Hover fill for marigold primary CTA |
| **Full Liquid (Fill / Stroke)** | `--color-tier-full` / `-line` | `#38BDF8` / `#0284C7` | `#38BDF8` / `#38BDF8` | Allocation bar, dots, badges (`#111111` ink on fill), 2px line |
| **Semi-Liquid (Fill / Stroke)** | `--color-tier-semi` / `-line` | `#34D399` / `#059669` | `#34D399` / `#34D399` | Allocation bar, dots, badges (`#111111` ink on fill), 2px line |
| **Non-Liquid (Fill / Stroke)** | `--color-tier-non` / `-line` | `#FDE047` / `#CA8A04` | `#FDE047` / `#FDE047` | Allocation bar, dots, maturity pill (`#111111` ink on fill), 2px line |
| **Self-Debt Primary / Bar** | `--color-debt-walnut` / `-taupe` | `#8B5A2B` / `#B08968` | `#D49A6A` / `#C49A76` | Progress tracks, dots, burn trend line, active items bars |
| **Delta Positive** | `--color-delta-up` | `#059669` | `#34D399` | Growth text / badge pill (`#DCFCE7`/`#065F46`, dark `#122B24`/`#6EE7B7`) |
| **Delta Negative** | `--color-delta-down` | `#DC2626` | `#F87171` | Negative bars & loss deltas (`#FEE2E2`/`#991B1B`, dark `#2F191C`/`#FCA5A5`) |

## 3. Typography & Geometry
- **Font Family:** `'Plus Jakarta Sans', system-ui, sans-serif` (weights `400`, `500`, `600`, `700`).
- **Numbers:** Apply `font-variant-numeric: tabular-nums lining-nums` globally on all currency values, percentages, dates, and table cells. Never use monospace fonts.
- **Scale:**
  - Page Heading: `20px` Bold (`700`), tracking `-0.02em`.
  - KPI Display: `30px` Bold (`700`) on wide desktop (`xl:`), scaling down smoothly on 4-column grids (`22px–26px`) and mobile (`22px–24px`), tracking `-0.02em`.
  - Card Title: `15px–16px` SemiBold (`600`).
  - Body / Table Cell: `14px` Regular/Medium (`400`/`500`).
  - Micro Label / Metadata / Table Header: `12px` Medium (`500`).
- **Spacing & Controls:**
  - Card padding: `20px` (`p-5`), grid gaps: `16px–20px` (`gap-4 md:gap-5`).
  - Desktop controls: `40px` height; mobile/tablet touch targets: `>= 44px`.
  - Table rows: `48–56px` minimum (`h-[52px]` body rows, `h-12` footer rows).
  - Standard forms & modals: `max-w-[560px]` (`AccountModal`, `SelfDebtModal`, `DataExportsModal`, `BulkUpdateDrawer`).
- **Radii:**
  - Cards & Modals: `rounded-3xl` (`24px`) on desktop, `rounded-2xl` (`16px`) on mobile.
  - Floating Nav Dock, Buttons, Popover Segments & Filter Pills: `rounded-full`.
  - Inputs & Table Wrappers: `rounded-xl` (`12px`).
  - Progress Bars & Segmented Bar: `rounded-full` (6px thin tracks; 40px height for `Liquidity allocation` with `#111111` labels inside).

## 4. Brand Mark (`The Liquidity Stack`)
- Standalone SVG icon (`public/favicon.svg`, `src/components/Logo.tsx`, `viewBox="0 0 64 64"`):
  - Dark slate vertical spine (`#1F2937` light / `#E5E7EB` dark) with rounded bottom-right foot.
  - Top bar (`#38BDF8`, widest), middle bar (`#34D399`, medium), bottom bar (`#FDE047`, shortest) — each with rounded top-left and bottom-right corners.
- Header lockup: `24px` icon + `8px` gap + bold `Finerra` wordmark (`16px`, tracking `-0.015em`; slightly tighter at `< 360px`). No sub-badge.

## 5. Responsive Layout Spec
- **Desktop (`>= 1024px`, Priority):** `max-w-[1200px]` centered container INCLUDING `24px` outer gutters (`px-6`), airy `82px` header (`py-4` + `50px` pill nav dock with `40px` inner tab buttons), `16px–20px` grid gaps, `40px` controls. At `>= 1280px`, 3-column header grid mathematically centers the pill nav.
- **Tablet (`768px–1023px`):** `max-w-[1200px]` container (`24px` gutters), 2-column KPI grid, stacked Insights charts, floating bottom pill nav dock (before header controls collide), viewport-clamped header dropdowns.
- **Mobile (`< 768px`):** `16px` outer gutters (`px-4`), single-column stacked cards (`rounded-2xl`), centered floating bottom pill nav dock (`Overview`, `Wealth`, `Self-Debt`, `Insights`, `>= 44px` touch targets, safe-area inset padding), top bar shows `[Logo] Finerra` + file status pill + privacy eye + settings gear + compact `+` CTA (`44px` touch targets), Self-Debt 7-column table transforms into structured item cards.
