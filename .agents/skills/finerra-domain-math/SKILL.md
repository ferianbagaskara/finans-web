---
name: finerra-domain-math
description: Provides exact mathematical formulas, date clamping rules, and historical series derivation for Finerra wealth and self-debt calculations. Use whenever implementing or debugging src/engine/*, CSV exports, or Insights trend charts. Do NOT use for pure CSS or layout changes.
---

# Finerra Domain Math Skill

## 1. Local Calendar Dates (`src/engine/dates.ts`)
- Represent all stored dates as `YYYY-MM-DD` strings.
- Never parse `YYYY-MM-DD` with `new Date(str)` (which interprets UTC midnight and shifts dates across timezones like WIB/UTC+7). Parse integer `(year, month, day)` explicitly.
- Month arithmetic clamps to the last valid day of the target month:
  - `2026-01-31 + 1m → 2026-02-28`
  - `2028-01-31 + 1m → 2028-02-29`
- Exact day difference uses UTC midnight of explicit `(y, m - 1, d)` integers divided by `86_400_000` so DST transitions never cause off-by-one errors.

## 2. Wealth & Liquidity (`src/engine/wealth.ts`)
- **Same-day upsert:** Updating an account twice on the same `YYYY-MM-DD` replaces that day's snapshot rather than duplicating.
- **Carry forward:** For any closed calendar month-end `M`, an account's balance is its latest snapshot with `date <= M` (or `0` if none exists).
- **Current month:** Always plots Live Wealth (latest snapshot per account as of `today`).
- **MoM `%`:** Return `null` if prior month total is missing or `0`. Otherwise `((current - prior) / prior) * 100`.
- **30-day maturity highlight:** True for `non_liquid` accounts with `maturityDate` where `diffDays(today, maturityDate) <= 30` (includes already matured `<= 0`).

## 3. Self-Debt Payoff (`src/engine/selfDebt.ts`)
- Let `totalDays = Math.max(1, diffDays(boughtDate, refreshDate))`.
- `rawDailyBurn = purchasePrice / totalDays`.
- `rawMonthlyBurn = rawDailyBurn * 30` (30-day equivalent).
- For an active item on evaluation date `D`:
  - `elapsedDays = clamp(diffDays(boughtDate, D), 0, totalDays)`.
  - `remainingDays = Math.max(0, totalDays - elapsedDays)`.
  - `remainingAmount = Math.round(purchasePrice * (remainingDays / totalDays))`.
  - `paidOffPercent = (elapsedDays / totalDays) * 100`.
  - `remainingMonthsLabel`: if `remainingDays === 0` → `0 mo`; if `remainingDays < 30` → `< 1 mo left`; else `${(remainingDays / 30).toFixed(1)} mo left`.
- **Status derivation:**
  - If `closedEarlyDate` exists → `closed_early` (realized daily cost = `(purchasePrice - (resalePrice ?? 0)) / Math.max(1, diffDays(boughtDate, closedEarlyDate))`).
  - Else if `today >= refreshDate` → `paid_off` (with `bonusDays = diffDays(refreshDate, today)`).
  - Else → `active`.
- **KPI Totals:** Sum `rawDailyBurn` and `rawMonthlyBurn` **unrounded** across all `active` items, then apply `Math.round()` once for display.
- **Historical Trends (Insights):** For each month point `D` (closed month-end, or `today` for the current month), an item counts as active on `D` iff `boughtDate <= D && D < refreshDate && (!closedEarlyDate || D < closedEarlyDate)`.
  - `monthlyBurnTrend[M]` = `Math.round(sum(rawMonthlyBurn of active items on D))`
  - `activeItemCountTrend[M]` = `count(active items on D)`
