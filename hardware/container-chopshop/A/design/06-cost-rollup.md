# 06 — Cost roll-up

**Purpose.** Add up what the container chopshop costs to build and to run, in dollars, from the shop plan — with a low, expected and high range, the source or the words "needs quote" on every line, and a check against the build cost ceiling (NEED-024).

| | |
| --- | --- |
| **Project** | container-chopshop |
| **Revision** | A |
| **Status** | DRAFT |
| **Date** | 2026-12-25 |
| **Document** | 06 of 07. Subsystem: cost roll-up. Lab file `src/bench/lab/shop/cost.ts`; study id `shop-cost`; group `cost`; name "Shop cost"; says "Adds up what the shop costs to build and run, and says how sure it is." |
| **Needs covered** | NEED-024 (build cost ceiling — must), NEED-002 (work per run — cost per run and per kit), NEED-012 (service — electrical hardware from the power study's single-line) |
| **Needs not covered here** | layout and reach (doc 01), power limits (doc 02), air and heat (doc 03), throughput and storage (doc 04), safety case (doc 05) |

This document designs one Bench analysis. It does not change code. Section 8 says where the code goes.

## 1. The answer in one line

With the illustrative price table of Section 10 (T6), the listed fit-out items cost **$540,427 expected, from $394,171 low to $696,044 high** at concept maturity L1, with a **20 % contingency** of $90,071. Nothing is quoted yet: every machine price in that table is a placeholder that says "needs quote". Because the ceiling is TBD (BL-03), the ceiling check **cannot pass or fail** and says so. An illustrative 8 h allocation (not enough time for the seven-kit schedule in 04) costs **$285.67** before stock and **$703.27** with example stock for the NEED-002 target (1 furniture kit, 5 drone frames, 1 humanoid link set, $100.47 average per kit). All of it is arithmetic and tables in TypeScript; no Rust engine kernel, because nothing here works the processor hard.

| Word | What it means here |
| --- | --- |
| **Priced line** | One thing to buy or do, with a quantity, a unit, three dollar amounts and a source. |
| **Range** | Three dollars: `low`, `expected` (the best single guess) and `high`. |
| **Confidence class** | Evidence, with indicative spreads only: `quote` ±10 %, `catalogue` ±20 %, `estimate` ±30–50 %. |
| **Contingency** | Extra money held back for what is not known yet. It is a policy rate by design maturity, not a measured fact. |
| **Roll-up** | Adding every priced line up, group by group, into one low / expected / high total. |
| **Operating cost** | What one run uses up: electricity, consumables, tool wear, maintenance reserve and stock. |

## 2. What the Bench does today and why it is not enough

| File | What it does | Why it does not cover a facility |
| --- | --- | --- |
| `src/bench/materials/` — `types.ts` (`Size`: `price`, `cur`, `buys`, `shop`, `month`, `from`, `mm`, `kg`), `index.ts` (`RATES`, `dollars()`), `buy.ts` (`Buy`, `basket()`, `Sure = "shop" \| "worked out" \| "by weight"`), `sources.ts` (every page), `boards.ts`, `prints.ts`, `metals.ts`, `fibres.ts` | Real shop prices for materials and small parts, each with the shop, month, page and currency. Converted to dollars at the ECB rates of 22 December 2026 (1 GBP = 1.2786 USD, 1 EUR = 1.069 USD), tax added where the page left it off. E.g. `boards.ts` key `ply`: one 18 mm, 2440 × 1220 mm birch ply sheet, £106.98 at Sheet Materials Wholesale, Dec 2026 = $136.78; `prints.ts`: 1 kg PLA spool, £18 = $23.01; `metals.ts`: aluminium plate H111, €14.29/kg = $15.28/kg; `fibres.ts`: carbon plate 300 × 200 × 2 mm, €20.63 = $120.91/kg (at 1,520 kg/m³). | Hobby and small-product prices only: no industrial cores (spindle, robot arm, servo drive, PLC, safety scanner, make-up air unit, heat pump, compressor, dust collector). One number per item, not a range. `sure` says how the price was obtained, not how unsure it is. No labour, engineering time, installation, contingency, operating cost, cost per kit or ceiling. It knows nothing about a shop plan. |
| `src/bench/lab/book/lasting.ts:668-725` — `worth`, `worthOf` | Target costing: given parts with prices, and the jobs they do, says which parts cost more than their worth (Horváth and Seidenschwarz; Tanaka's zone). `docs/engineering-list.md:201` lists it as "Doing the same job for less money", tested against a burger, a car, a pen and a pencil. | The prices are typed in by the caller; nothing is sourced or ranged. It judges value for money on one product, not the cost of a building, machines, labour or a run. No totals to compare with a ceiling. |
| `src/bench/machine/papers/brief.ts:46-51, 65, 79` — `spent`, `inIt`, `priceOf`; `papers/scene.ts:16-18` — `total`, `sum`; `papers/guide.ts:53-71`; `studio/tools.ts:353` `make_files` | Adds up a finished design's parts and extras from the materials library and writes a shopping list into the guide: "Buy these, about $X. Rough hobby-shop prices, not quotes", a material table with shop and month, and "Make these, about $X of material". Sets cost requirements "Stay near its cost" and "Stay near its parts budget" (10 % over, rounded to $5). `make_files` runs every check first and writes nothing for a design that fails. | One product's parts on a bench. One number, no low / expected / high, no confidence class. No machines, frames by mass, electrical gear, engineering or installation time, contingency, stock per kit, operating cost per run or ceiling. |
| `src/bench/lab/finding.ts:4-24` | The shared `Finding` shape: `value`, `limit`, `unit`, `better`, `ok`, `margin`, `says`, `how`, `sums`, `fixes`, `advice`. `finding()` computes `margin`; a zero limit would give `margin = 0` even when nothing is wrong (see Section 6). | Ready to reuse; gives no cost checks of its own. |
| `src/bench/studio/study.ts:25, 32` | `Group = "strength" \| "air" \| "heat" \| "making" \| "life" \| "power" \| "control" \| "risk"`; `studies(b)` builds the list for one `Built` machine; `Study` has `id`, `group`, `name`, `says`, `takes`, `advice`. | No `cost` group. No study reads a shop plan. `src/bench/shop/` does not exist yet. |
| `docs/engineering-list.md` | 127 topics the Bench can work out. | The only money topic is `worth`. No row for a build cost roll-up, ranges, labour, contingency, operating cost or a budget. This is "Missing" today. |
| `docs/mcp.md` | Tool list: `study_design`, `change_design`, `read_design`, `find_fixes`, `make_files`, `work_out` and the rest. | No tool sets a price line from a supplier quote or sets a build cost ceiling. |

**Gap in one sentence.** The Bench can price a stool from a hobby shop one material at a time. It cannot add up what a robotic microfactory costs to build, how sure that number is, what a run costs, or whether it fits a budget nobody has named yet.

## 3. What the subsystem must answer

Each check is one `Finding` with id `shop-cost.<short-name>`. `ok = margin ≥ 1`; `margin = limit / value` for "less" and `value / limit` for "more". A finding marked *advice* never counts as a failure. An *unresolved* finding has `ok: false` and `advice: true`, and its sentence says why it cannot pass or fail — it can never read as a pass.

| Check id | Finding name | What it checks | Limit | Unit | Better | Need |
| --- | --- | --- | --- | --- | --- | --- |
| `shop-cost.ceiling-expected` | Build cost, expected, against the ceiling | Expected build total (including contingency) vs the build cost ceiling. While the ceiling is unset: unresolved (advice, `ok` false, "No ceiling is set, so this cannot pass or fail"). | `buildCeilingUsd` (brief: TBD, BL-03) | USD | less | NEED-024 |
| `shop-cost.ceiling-high` | Build cost, high, against the ceiling | High build total vs the ceiling, separately from expected. Same unresolved rule. | `buildCeilingUsd` | USD | less | NEED-024 |
| `shop-cost.unpriced-lines` | Unpriced lines | Number of priced lines with no price (`low`, `expected`, `high` all null, source "needs quote"). Fails loudly and names the lines. While any line is unpriced the ceiling checks refuse to pass. | 0 lines | lines | less | NEED-024 |
| `shop-cost.line-range` | Line ranges in order | Number of lines whose range is not in order (`low ≤ expected ≤ high`) or has a negative number. Fails loudly and names the lines. | 0 lines | lines | less | — |
| `shop-cost.run-cost` | Cost of one 8 h run | Operating cost of one 8 h run, including stock for the kits it makes. Unresolved advice while no target is set. | `runCostTargetUsd` (unset) | USD/run | less | NEED-024, NEED-002 |
| `shop-cost.cost-per-kit` | Cost per kit | Run cost ÷ kits in the run. Unresolved advice while no target is set. | `kitCostTargetUsd` (unset) | USD/kit | less | NEED-024, NEED-002 |
| `shop-cost.quoted-share` | Backed by a quote or catalogue | Share of the expected build subtotal whose line has a verified quote or catalogue entry. **Advice.** | 100 % | % | more | NEED-024 |

## 4. Inputs and parameters

Inputs come from the shop plan (`src/bench/shop/`): the module list and its masses, the power study's single-line and load schedule (doc 02), the air study's equipment list (doc 03), the tray and stock plan (doc 04), and the price book of priced lines. The ranges below are proposed input rules, not measured limits. Plan outputs are read-only here. Example `change_design` settings, e.g. `set: { buildCeilingUsd: 600000, maturity: "L2", tariffUsdPerKwh: 0.28, steelUsdPerKg: 3.4 }`.

| Name | Symbol | Unit | Default | Allowed range | Source |
| --- | --- | --- | --- | --- | --- |
| `buildCeilingUsd` | C | USD | unset (TBD) | 0 or more, or unset | NEED-024; brief §4.6, BL-03 |
| `maturity` | — | — | `"L1"` | `"L1"`, `"L2"`, `"L3"` | brief §8 fidelity gates |
| `contingencyPct` | p | % | from maturity: L1 20, L2 15, L3 10 | L1 20–25, L2 12–18, L3 8–12 | **Policy default, to confirm** (brief gives no rate) |
| `steelUsdPerKg` | c_steel | USD/kg | 3.00 | 1.50–6.00 | Illustrative default, needs quote |
| `rackFrameSteelKg` | m_steel | kg | 1,216 (= 5,000 − 3,784) | 500–5,000 | Brief 4.2 (~5 t with machines); doc 01 hand-off: 3,784 kg modules + ~1.2 t frame |
| `fabHours` | h_fab | h | 520 | 100–2,000 | Estimate, to confirm |
| `shopRateUsdPerH` | r_shop | USD/h | 85 | 40–200 | Policy default, to confirm |
| `engineeringDays` | d_eng | day | 90 | 10–300 | Estimate, to confirm |
| `engineeringDayRateUsd` | r_eng | USD/day | 700 | 300–1,500 | Policy default, to confirm |
| `installDays` | d_inst | day | 20 | 2–80 | Estimate, to confirm |
| `installDayRateUsd` | r_inst | USD/day | 800 | 400–1,600 | Policy default, to confirm |
| `certAllowanceUsd` | A_cert | USD | 8,000 | 0–50,000 | Named allowance only; not a quote |
| `diversifiedKw` | P_div | kW | 47 | from plan | Brief 4.3; doc 02 hand-off |
| `runHours` | h_run | h | 8 | 1–24 | Brief SC-001, NEED-002 |
| `tariffUsdPerKwh` | c_el | USD/kWh | 0.20 | 0.05–0.60 | **Example tariff, a parameter, not a sourced fact** |
| `consumablesUsdPerH` | c_con | USD/h | 6.00 | 0–100 | Illustrative default, to confirm |
| `toolWearUsdPerH` | c_wear | USD/h | 9.50 | 0–100 | Illustrative default, to confirm |
| `maintenanceReservePct` | r_m | %/yr | 4 | 1–10 | Policy default, to confirm |
| `runsPerYear` | N_runs | runs/yr | 250 | 50–365 | Policy default, to confirm |
| `stockScrapPct` | s | % | 15 | 0–40 | Policy default, to confirm |
| `kitsPerRun` | N_kits | kits | 7 (1 furniture + 5 drone + 1 humanoid link set) | from doc 04 | NEED-002 target, not the §2 first demonstration |
| `runCostTargetUsd`, `kitCostTargetUsd` | — | USD | unset | 0 or more, or unset | Not in the brief; advice only when set |
| `<kit>.stock` | — | sheets, kg | furniture: 1 ply sheet; drone frame: 0.5 kg Al, 0.2 kg C, 0.2 kg filament; humanoid link set: 1.2 kg Al, 0.1 kg C, 0.6 kg filament | 0 or more | **Illustrative defaults** pending actual cut lists and BOMs |
| `plySheetUsd`, `aluUsdPerKg`, `carbonUsdPerKg`, `filamentUsdPerKg` | — | USD, USD/kg | 136.78, 15.28, 120.91, 23.01 | from library | `materials/boards.ts`, `metals.ts`, `fibres.ts`, `prints.ts`; ECB rates 22 Dec 2026 (`materials/index.ts`) |

**Hand-offs in.** From doc 01: module list and masses (3,784 kg total; frame ~1.2 t; heaviest piece 210 kg). From doc 02: 37 circuits — breakers (16 × 6 A, 17 × 10 A, 2 × 16 A, 1 × 20 A, 1 × 25 A), cable 386 m (65 m of 1.5 mm², 179 m of 2.5 mm², 126 m of 4 mm², 16 m of 6 mm²), 37 isolators, 37 sub-meters, 2 PSUs (10 A + 4 A), 38 E-stop devices costed (28 buttons in 05 plus 10 unallocated allowances, not 38 validated locations), 1 safety relay, 37 contactors, 48-way board, main switch, door disconnect, 4.8 kWp solar; diversified 47 kW. From doc 03: cooling 30 kW (3 units), make-up air 5,200 m³/h, heating 10 kW, compressor 400 L/min at 8 bar with 100 L receiver, extraction 4,500 m³/h. From doc 04: six jobs complete by 8 h, seven by 30,340 s in the synthetic schedule. The 8 h cost fixture is a comparison only. For a scheduled estimate charge at least the booked slot and include any overrun. Treat 47 kW as an assumption, not a measured average; no solar credit. Reprice the undersized climate equipment and revise the electrical input per 02–03 before using this for budgeting. Use completed kits for actuals. None of these prices exist in the Bench today; they enter as priced lines.

**Scope gate (BL-03).** The ceiling covers fit-out **including failed iterations**. T6 tests only its listed lines, not a complete build. For the live study reconcile every module and shared system against priced lines or named lots. Add `allow.iterations` for failed builds and rework, separate from contingency for remaining uncertainty. Require coverage for fire protection, safety circuits, the extra battery station if required, cooling and extraction fixes, compressor starting, site works and outdoor skid. Confirm whether the box, insulation, utilities and delivery are supplied separately. Record exclusions with the maker’s decision; make each missing in-scope item an unpriced line (`needs quote`), never zero. Until scope closes, no NEED-024 pass or build release. A numeric pass on example data is not evidence for the brief’s L2 quotes (±30 %) or L3 BOM and quote review.

**The priced-line record.** One line is one thing to buy or one job to do. `low`, `expected` and `high` are USD per unit; the line total is quantity × each. Setting all three to `null` with source "needs quote" marks a line as unpriced; setting only some of them, or a negative number, is malformed and throws.

```ts
type PricedLine = {
  id: string;            // stable key, e.g. "core.spindle"
  group: "core" | "fabricated" | "electrical" | "labour" | "install" | "allowance";
  module?: string;       // a module id in the shop plan; omitted for shared items
  item: string;          // what it is, in plain words
  qty: number;           // must be > 0
  unit: "ea" | "kg" | "m" | "h" | "day" | "lot";
  low: number | null; expected: number | null; high: number | null;  // USD per unit
  confidence: "quote" | "catalogue" | "estimate";  // quote ±10 %, catalogue ±20 %, estimate ±30–50 %
  source: string;        // a URL, or the exact text "needs quote"
};
// example: { id: "core.spindle", group: "core", item: "CNC spindle, 2.2 kW with VFD", qty: 2, unit: "ea",
//   low: 2000, expected: 2500, high: 3000, confidence: "estimate", source: "needs quote" }
// line totals: 2 × 2000 = 4,000 low; 2 × 2500 = 5,000 expected; 2 × 3000 = 6,000 high
```

| Confidence class | Spread around expected | What it means | Where it is set |
| --- | --- | --- | --- |
| `quote` | ±10 % | Written supplier quote for the exact item, still valid | Supplier |
| `catalogue` | ±20 % | Published price list or web shop for the same item | Supplier page |
| `estimate` | ±30–50 % | Judged from similar items, no page to point at | This study (policy) |

The spread is a record, not an automatic rule: code checks that `low ≤ expected ≤ high` and warns when a range is wider or narrower than its class suggests, but keeps the numbers the estimator gave.

## 5. Outputs

`shopCost(plan: ShopPlan, opts?: { prices?: PricedLine[] }): CostResult` returns:

```ts
type Money = { low: number; expected: number; high: number };
type CostResult = {
  findings: Finding[];
  lines: (PricedLine & { lineLow: number | null; lineExpected: number | null; lineHigh: number | null; share: number | null })[];
  groups: { group: string; lines: number; subtotal: Money }[];
  totals: { subtotal: Money; contingency: Money & { pct: number }; total: Money } | null;
  complete: boolean;          // false when any line lacks a price or a range is out of order
  unpriced: string[];         // ids of unpriced lines, stable id order
  drivers: { id: string; item: string; expected: number; share: number }[];
  operating: { kwh: number; electricity: number; consumables: number; toolWear: number; maintenance: number;
               fixedRunCost: number; stockRun: number; costPerRun: number; costPerKit: number;
               kits: { name: string; qty: number; stockEach: number; shareRun: number; costEach: number }[] } | null;
  ceiling: { usd: number; expectedMargin: number; highMargin: number } | null;
  files: { "cost-bom.csv": string; "cost-summary.csv": string; "operating-cost.csv": string } | null;
};
```

It returns:

- **Findings:** the seven checks of Section 3, worst first, advice last, each with `says`, `how`, `sums` line by line, `fixes` already tried by code, `source` and `limits`.
- **Costed Bill of Materials (BOM):** every priced line with group, module, item, quantity, unit, line low / expected / high, confidence, source and share of the expected subtotal. `make_files` writes it as `docs/cost-bom.csv` — one row per line, one column per field, a snapshot regenerated after quotes change.
- **Cost breakdown:** group subtotals (core, fabricated, electrical, labour, installation, allowance), subtotal, contingency (rate and dollars), totals low / expected / high, and counts of priced and unpriced lines. `make_files` writes `docs/cost-summary.csv`.
- **Top cost drivers:** the lines sorted by expected cost with their share of the subtotal, plus a bar `Plot` for the UI.
- **Operating cost:** electricity (kWh and dollars), consumables, tool wear, maintenance reserve, stock per kit and for the run, cost per run and cost per kit type, written as `docs/operating-cost.csv`.
- **Files:** the three CSVs above, written by `make_files` beside the existing shopping list, with the same rule — nothing is written for a design that fails a check.

**Top drivers in T6** (share of the $450,356 expected subtotal before contingency):

| Line | Item | Expected USD | Share |
| --- | --- | ---: | ---: |
| `lab.eng` | Engineering and design labour | 63,000 | 14.0 % |
| `core.cobot` | Assembly cobots (4) | 56,000 | 12.4 % |
| `fab.labour` | Fabrication labour | 44,200 | 9.8 % |
| `core.arm` | 6-axis transfer arm | 28,000 | 6.2 % |
| `core.cooling` | Cooling units / heat pumps (3) | 24,000 | 5.3 % |
| `core.pnp` | Pick-and-place and reflow | 16,000 | 3.6 % |
| `inst.commission` | Installation and commissioning | 16,000 | 3.6 % |
| `core.extract` | Dust collectors and fume extractor | 14,500 | 3.2 % |

The top five lines are 47.8 % of the subtotal; the top ten are 63.4 %.

**Cost per kit in T6:**

| Kit | Stock (with 15 % scrap) | Share of run cost | Total per kit |
| --- | ---: | ---: | ---: |
| Furniture kit (1) | 136.78 × 1.15 = 157.30 | 40.81 | **198.11** |
| Drone frame kit (5) | 36.424 × 1.15 = 41.89 | 40.81 | **82.70** |
| Humanoid link set (1) | 44.233 × 1.15 = 50.87 | 40.81 | **91.68** |
| **Target stock + 8 h allocation** | **417.60** | **285.67** | **703.27** |

## 6. How the sums work

**Roll-up.** For each line i: L_i = qty_i × low_i, E_i = qty_i × expected_i, H_i = qty_i × high_i. Sum within each group, then over the six groups: S_L, S_E, S_H. Ranges combine by **adding lows to lows, expecteds to expecteds and highs to highs**. State plainly: this is conservative, not a statistical sum. It assumes every line could come in at its low at once, or every line at its high at once. Real prices do not all move together, so the range is a budget envelope, not a confidence interval. Mixing (adding root-sum-squares) would be narrower and is deliberately not used.

**Contingency rule.** Contingency is held back on top of the subtotal, at a policy rate by design maturity: L1 20 % (allowed 20–25 %), L2 15 %, L3 10 %. These are policy defaults in this document, not facts from the brief. Contingency is added to each of the three totals with the same rate: T_L = S_L × (1 + p), T_E = S_E × (1 + p), T_H = S_H × (1 + p). The rate is a knob; the level is shown in `sums` so nobody mistakes it for a quote.

**Confidence classes.** `quote` ±10 %: a written supplier quote for the exact item, inside its validity. `catalogue` ±20 %: a published price list or web shop for the same item, in the same currency converted at the stated rate. `estimate` ±30–50 %: judged from similar items with no page to point at. Classes describe evidence, not guarantees. A placeholder is always an estimate, even at ±20 %; flag narrow ranges. Count only matching, dated catalogue entries or valid quotes in quoted-share, not arbitrary links. Keep supplier, currency, tax basis, date and expiry with the source record.

**Scope and ceiling.** When the ceiling C is set: `margin_expected = C / T_E`, `margin_high = C / T_H`, both `better: "less"`. They are separate findings so a plan can pass on expected and fail on high, and the sentence says which. When C is unset the finding is unresolved: `value = T_E` or `T_H`, `limit = NaN`, `margin = NaN`, `ok = false`, `advice = true`, and `says` reads "No ceiling is set, so this cannot pass or fail." If any line is unpriced, both ceiling findings become unresolved with "Cannot compare with the ceiling: N lines have no price (names)" even when C is set. Return `ceiling: null` when unresolved. Render non-finite fields as null in JSON with the explanation, never a zero budget. Unresolved advice does not clear BL-03.

**Zero limit.** `finding()` (`finding.ts:16`) computes `limit / Math.max(1e-12, value)`, which gives 0 when both are 0. For the two count checks (`unpriced-lines`, `line-range`, limit 0, better less) the finding is built directly: `ok = count === 0`, `margin = count === 0 ? 1 : 0`. For a zero-cost total use direct comparison (margin 1 at equality); a zero subtotal leaves quoted-share unresolved.

**Operating cost.** Fixed part of a run: electricity = P_div × h_run × c_el; consumables = c_con × h_run; tool wear = c_wear × h_run; maintenance reserve = T_E × r_m ÷ N_runs. Run cost = that sum + stock for the kits made. Stock per kit = Σ (amount × material price) × (1 + s). Cost per run = fixed part + stock; cost per kit (average) = cost per run ÷ N_kits; cost per kit type = its own stock + fixed part ÷ N_kits. Use fractional rates (20 % = 0.20). Scrap here means extra stock relative to net use, not a fraction of purchases. Assume reusable leftovers; this is consumption, not whole packs ordered. The maintenance base includes contingency by policy. Equal overhead per kit is a convention, not a time allocation.

**Steps.** (1) Validate: unique ids, known group, known module when named (else throw naming the line), finite qty > 0, positive integer kit count matching the mix, finite nonnegative prices when supplied, confidence and source consistent, all three of low / expected / high present or all absent; anything else throws and no total is returned. (2) Split priced and unpriced lines; check ranges in order. On missing or reversed prices return failed checks naming the lines, `complete: false`, null totals, ceiling and operating result, empty groups and drivers, and no exports. Keep dependent findings unresolved. (3) Roll up per group and subtotal; add contingency; compute totals. (4) Build the ceiling findings, unpriced and range findings, quoted-share advice finding. (5) Compute operating cost per run and per kit. (6) Sort drivers and take shares. (7) Try each fix in Section 7 by changing a line or a knob and rolling up again. Totals always carry all three numbers; a total without a low or high cannot be constructed.

**Units and accuracy.** USD, to the cent for display, full precision in sums. Totals are rounded once from full precision, so adding up the rounded rows by hand can differ by a cent or two (T6: 417.60 + 285.67 shows 703.27, exact 703.271302 → $703.27; rounded kit prices sum to $703.29). Quantities: pieces, kg, m, h, days, lots. The arithmetic is exact for the numbers given; what is not exact is the inputs. Every price is either sourced or marked "needs quote", and no default placeholder is ever shown as a source. Nothing here needs the Rust engine: it is a few hundred additions, one sort and a handful of policy multiplications — T8 proposes a benchmark, not a measured result. AGENTS.md sends heavy simulation to `engine/`; cost sums are not simulation.

**Worked example — checkable by hand.**

- Steel by mass: 5,000 kg × $3.00/kg = **$15,000** (the brief's whole rack-plus-machines mass). In T6 the machines (3,784 kg) are priced as bought cores, so only the frame steel is priced by mass: 1,216 kg × $3.00 = **$3,648**; low 1,216 × 1.50 = 1,824; high 1,216 × 4.50 = 5,472.
- Electricity: 47 kW × 8 h = **376 kWh**; × $0.20/kWh = **$75.20**. The brief's solar note uses ~30 kW average: 30 × 8 = 240 kWh × $0.20 = **$48.00**; both are shown. At $0.30/kWh the bill is $112.80.
- Maintenance reserve: $540,427.20 × 4 % = $21,617.09 a year; ÷ 250 runs = **$86.47** a run.
- Fixed run cost: 75.20 + 48.00 + 76.00 + 86.47 = **$285.67**.
- Run cost without stock, shared over the run's kits: $285.67 ÷ 7 = **$40.81** per kit.
- Stock for the target: ply $136.78; 5 drone frames × $36.424 = $182.120; humanoid link set $44.233; total **$363.133**; with 15 % scrap × 1.15 = **$417.60**.
- Run cost with stock: 285.668352 + 417.60295 ≈ **$703.27**; ÷ 7 kits = **$100.47** average per kit.
- Schedule sensitivity (04 T6): 30,340/3,600 h × (47 × 0.20 + 6 + 9.50) + 86.468352 + 417.60295 = **$713.92**, or **$101.99 per completed kit** for seven. This still excludes the HVAC redesign. Do not divide an eight-hour spend by seven delivered kits; account for unfinished stock separately.
- T6 groups, expected: cores 251,900 + fabricated 84,848 + electrical 26,608 + labour 63,000 + installation 16,000 + allowance 8,000 = **$450,356.00** subtotal.
- Contingency at L1: 450,356.00 × 20 % = **$90,071.20**; expected total = **$540,427.20**.
- Low subtotal 328,475.60 × 1.20 = **$394,170.72**; high subtotal 580,036.40 × 1.20 = **$696,043.68**.

## 7. Fixes the Bench can suggest

Each fix is tried by code: the line or knob is changed, the roll-up runs again, and the new total and new margin are put in `says` (the `Finding.fixes` record holds `says`, `change` and `margin`). Numbers below use T6 with a ceiling of **$500,000**, which fails on both expected (0.925) and high (0.718).

| Fix | Change | New expected total | Margin vs $500,000 |
| --- | --- | ---: | ---: |
| Drop a process: send electronics placement and reflow out | remove `core.pnp` | 521,227.20 | 0.959 |
| Choose a lower-cost core: used transfer arm ($12,000 not $28,000) | `core.arm` 8,400 / 12,000 / 15,600 | 521,227.20 | 0.959 |
| Lighten the frame 30 %: 851 kg steel, 364 h labour | saves $14,355 before contingency | 523,201.20 | 0.956 |
| Reduce spec: 2 assembly cobots instead of 4 | `core.cobot` qty 2 | 506,827.20 | 0.987 |
| Drop roof solar | remove `elec.solar` | 533,227.20 | 0.938 |
| Two together: 2 cobots and a used arm | both changes | 487,627.20 | **1.025 — expected only** |
| Raise the ceiling (advice only, not a saving) | `buildCeilingUsd` 540,427.20 (expected) or 696,043.68 (high) | 540,427.20 | 1.000 expected; 1.000 high |

These are isolated sensitivities, not approved changes. The combined case still costs $627,403.68 high (696,043.68 − 1.2 × (36,400 + 20,800)), over budget. Reprice outsourcing, recheck all affected studies including structural capacity, reach, safety and throughput, and obtain approval for scope changes before accepting savings. The solver lists fixes that help, best new margin first. Raising the ceiling is labelled advice and never counts as a cost saving. For the `unpriced-lines` finding the fixes are "get a quote for this line", in stable id order because their values are unknown. For `quoted-share`, rank priced estimates by expected spend. When no ceiling is set the ceiling findings carry no fixes; the report still names the three biggest lines to get quotes for first.

## 8. Where it plugs in

- **Lab file:** `src/bench/lab/shop/cost.ts`. Exports `shopCost(plan, opts?)` returning `{ findings, lines, groups, totals, drivers, operating, files }`, with helpers `rollUp(lines, pct)`, `lineTotals(line)`, `contingencyFor(maturity)`, `operatingCost(totals, plan)` for tests. It imports only the `Finding`/`finding` helpers (`src/bench/lab/finding.ts`), the material prices via `src/bench/materials/` (`material()`, `dollars()`, `RATES`) and the shop plan types from `src/bench/shop/`. No Rust call.
- **Study registry** (`src/bench/studio/study.ts`): add `"cost"` to `Group` (line 25) beside `strength | air | heat | making | life | power | control | risk`. Add the study for a shop plan: `{ id: "shop-cost", group: "cost", name: "Shop cost", says: "Adds up what the shop costs to build and run, and says how sure it is.", takes: 0.05 }`. Dispatch `shopCost` through `shopStudy(plan, e, id, args)` in `src/bench/shop/studies.ts` (07).
- **Tools** (`src/bench/studio/tools.ts`): no new name needed for the study itself — `study_design { id, study: "shop-cost" }` returns findings and the breakdown data. `change_design` accepts the knobs in Section 4 (`buildCeilingUsd`, `maturity`, `contingencyPct`, `steelUsdPerKg`, `tariffUsdPerKwh`, `runHours`, `engineeringDays` …). `read_design` lists them with allowed ranges. `find_fixes` reads `fixes[].change`. `make_files` writes `docs/cost-bom.csv`, `docs/cost-summary.csv` and `docs/operating-cost.csv` when a cost study has run for the design; `work_out` is not used (no data-book sum by name).
- **One new tool call: `record_quote`.** `takes: { id, lines: [{ lineId, low, expected, high, source }] }`; `returns: { totals: { low, expected, high }, ceiling: { usd, expectedMargin, highMargin } | null, unpriced: string[], findings: Finding[] }`. After checking the dated supplier evidence and unit basis it sets those lines to confidence `quote`, stores the source link, and re-runs the roll-up. It refuses unknown line ids, negative numbers and a range out of order, naming the line; it never overwrites a line without a `lineId`.
- **Hand-offs out.** To `07-bench-integration.md`: the cost breakdown and CSVs. To `04-throughput-and-storage.md`: cost per run and cost per kit to compare schedules and mixes. To doc 02: nothing is fed back; the cost study only consumes the single-line quantities.
- **Screen:** a **Shop cost** panel under the new `cost` group shows the seven findings, a range bar (low / expected / high dollars with the ceiling marked, or the sentence "No ceiling is set"), the group breakdown, the top-drivers bar chart (reusing the existing `Plot` renderer), the unpriced-lines list with a "needs quote" tag, and the cost-per-run / cost-per-kit table. The same breakdown data is what `make_files` writes as CSVs. `src/bench/ui/Lenses.tsx` has its own group list (`KINDS`); add `cost` there too.

## 9. Limits

**What this does not cover.** Real supplier quotes — every industrial price in this document is an illustrative default until a quote replaces it. Tax, duty and shipping (they are simply not in the numbers; add a line if they must count; the material prices carry VAT where the page left it off). Currency change over time: material prices are converted at the ECB rates of 22 December 2026 held in `materials/index.ts`; a new rate date re-converts them. Financing, insurance and lead time. Certification is a named allowance only, not a quote for a conformity assessment; the real cost of R-04 standards work is unknown. No learning curve, no inflation escalation, failed iterations not yet priced in T6, no resale or salvage value. The 5,000 kg and ~1.2 t masses are themselves first-order estimates (floor rating R-01). Nothing here checks whether a price is a good price; `worth` does value, not sourcing.

**Assumptions and sources.** Contingency rates (20 / 15 / 10 %) and all labour rates, days, consumable and wear rates, maintenance reserve, runs per year and scrap percentage are policy defaults chosen in this document, to be confirmed against the maker's own numbers; they are never presented as sources. The only sourced prices are the stock materials from `src/bench/materials/` (18 mm birch ply £106.98 at Sheet Materials Wholesale; aluminium plate H111 €14.29/kg at Online Aluminium; carbon plate €20.63 for 300 × 200 × 2 mm at R&G, density 1520 kg/m³; PLA £18/kg at 3DJake UK), each with its page in `materials/sources.ts`. T5 freezes converted unit rates at cents before multiplying quantities. Aluminium is a “from” price. Carbon mass = 0.3 × 0.2 × 0.002 × 1,520 = 0.1824 kg; density is a proxy from `materials/main.ts` (`carbon`, Rock West, thicker plate), not a measured R&G value. These are library snapshots, not live offers. Run estimates exclude operator time, demand charges, capital recovery, hardware, harnesses and bought-in product components. They are not finished-product prices. **A placeholder is never written as a source:** every illustrative line's `source` is the literal text "needs quote", and `shop-cost.quoted-share` reports 0 % for T6 until real links replace them.

## 10. Test cases T1–T8

Proposed file: `tests/shopCost.test.ts`. Fixtures specify arithmetic expectations, not executed study tests. All money in USD.

**T1 — One priced line with a range.** *Given:* one line, `core.spindle`, qty 2, low 2,000, expected 2,500, high 3,000, maturity L3 (10 % contingency), ceiling unset; then ceilings 5,000, 6,000 and 6,600. *Expect:* line totals 4,000 / 5,000 / 6,000; totals 4,400 / 5,500 / 6,600 (contingency 400 / 500 / 600); with no ceiling both ceiling findings have `ok: false`, `advice: true`, `says` "No ceiling is set, so this cannot pass or fail."; ceiling 5,000 → expected margin 0.909 fails; ceiling 6,000 → expected 1.091 passes, high 0.909 fails; ceiling 6,600 → high 1.000 passes. *Proves:* range sum, contingency, unresolved never passes, expected and high judged separately.

**T2 — A module's bought cores and fabricated frame.** *Given:* mill tower: spindle 1 × (2,000 / 2,500 / 3,000); servo and drive 2 × (840 / 1,200 / 1,560); frame steel 120 kg × (1.50 / 3.00 / 4.50); fabrication 40 h × (70 / 85 / 110); maturity L3. *Expect:* lines 2,000 / 2,500 / 3,000; 1,680 / 2,400 / 3,120; 180 / 360 / 540; 2,800 / 3,400 / 4,400; subtotal 6,660 / 8,660 / 11,060; contingency 666 / 866 / 1,106; total 7,326 / 9,526 / 12,166. *Proves:* quantity × unit on mix of cores, mass and hours; group sum and range.

**T3 — Electrical hardware from a small single-line.** *Given:* T6 electrical unit rates (line amounts divided by quantities), 4 circuits (20 m of 2.5 mm², 25 m of 4 mm²), 4 breakers, 4 isolators, 4 sub-meters, 4 contactors, 5 E-stops, 2 PSUs, main switch + door disconnect, 48-way board, safety relay; maturity L2 (15 %). *Expect:* 11 electrical lines, subtotal 6,224.00 / 7,782.00 / 9,340.00 (e.g. 4 × 30 = 120 breakers; 20 × 3.00 = 60.00 cable 2.5; 25 × 4.20 = 105.00 cable 4); contingency 1,167.30; total 7,157.60 / 8,949.30 / 10,741.00. *Proves:* the power study's single-line quantities become priced lines, and cable is priced by length.

**T4 — Labour, contingency and the total range.** *Given:* steel 1,216 kg × (1.5 / 3.0 / 4.5); fabrication 520 h × (70 / 85 / 110); engineering 90 days × (500 / 700 / 900); installation 20 days × (640 / 800 / 1,040); maturity L1, then L2, then L3. *Expect:* subtotal 96,024.00 / 126,848.00 / 164,472.00; L1 20 % → 19,204.80 / 25,369.60 / 32,894.40 contingency → 115,228.80 / 152,217.60 / 197,366.40 total; L2 15 % → 110,427.60 / 145,875.20 / 189,142.80; L3 10 % → 105,626.40 / 139,532.80 / 180,919.20. *Proves:* labour lines, contingency by maturity, range sum with all three totals.

**T5 — Operating cost per run and per kit.** *Given:* 47 kW diversified, 8 h, tariff 0.20 (then 0.30); consumables 6.00/h; tool wear 9.50/h; build expected 540,427.20; reserve 4 %/yr, 250 runs/yr; NEED-002 target stock 363.133 before 15 % scrap; 7 kits. *Expect:* 376 kWh, electricity 75.20 (112.80 at 0.30); consumables 48.00; wear 76.00; reserve 86.47; fixed run cost 285.67; stock 417.60; run cost 703.27; cost per kit 100.47 average, with types 198.11 / 82.70 / 91.68; unrounded allocations sum to 703.271302, displayed ones to 703.29. At 0.30 the run costs 740.87. At 0.20 with 04’s 30,340 s time instead of 8 h expect 713.92 for seven. For the brief §2 first demonstration (1 of each, same 8 h slot), expect 285.668352 + 1.15 × (136.78 + 36.424 + 44.233) = 535.720902. *Proves:* each operating term, the example tariff is a parameter, cost per run and per kit.

**T6 — Illustrative container fit-out roll-up.** *Given:* only the 44 illustrative lines below (closed test fixture, not live scope), maturity L1; then ceiling unset, $500,000, $600,000 and $750,000. *Expect:* core 251,900, fabricated 84,848, electrical 26,608, labour 63,000, install 16,000, allowance 8,000 → subtotal 328,475.60 / 450,356.00 / 580,036.40; contingency 65,695.12 / 90,071.20 / 116,007.28; totals **394,170.72 / 540,427.20 / 696,043.68**; top drivers as in Section 5 (top five 47.8 %); unpriced-lines 0, line-range 0, quoted-share 0 % (advice); unset → unresolved advice; 500,000 → expected margin 0.925 fails, high 0.718 fails; 600,000 → expected 1.110 passes, high 0.862 fails; 750,000 → both pass (1.388, 1.078); fixes as in Section 7. *Proves:* the whole model end to end, drivers, and both ceiling behaviours.

**T7 — Failure cases that must fail loudly and never pass silently.** (a) Missing price: one line with all three amounts null, source "needs quote" → `unpriced-lines` value 1, limit 0, `ok: false`, `says` names the line; both ceiling findings unresolved with "Cannot compare with the ceiling: 1 line has no price"; totals flagged `complete: false`. (b) Unknown module: line names module `laser` not in the plan → throws Error naming the line and the module. (c) Negative or zero quantity → throws Error naming the line. (d) A line with expected set but `high` missing, or low > expected → throws "needs low, expected and high" / `line-range` fails naming the line; no total is returned. (e) Ceiling set below expected ($500,000 with $540,427.20) → `ceiling-expected` `ok: false`, margin 0.925, fix names the shortfall; never advice. (f) Missing iteration allowance in a live plan → name `allow.iterations`, block comparison even at $750,000. (g) Zero kits, duplicate ids, non-finite rates or a purported quote with source “needs quote” → reject with field or line id. *Proves:* no silent pass, no silent drop, loud errors and named lines.

**T8 — Performance.** *Given:* 5,000 priced lines in 6 groups plus 7 candidate fixes. *Expect:* roll-up, validation, sort and fixes in **under 50 ms** as a target. Time 30 full calls after 5 warm-ups, report machine, runtime, median and 95th percentile; compare the 95th percentile with `takes: 0.05` s. Not measured here.

**Illustrative price table for T6 — every row is an illustrative default, to be replaced by quotes.** Amounts are **line totals**, not unit prices; divide each by quantity for `PricedLine`. Group labels `fab` and `elec` mean `fabricated` and `electrical`. Every row is an estimate with source "needs quote"; even tight ranges have no supplier backing.

| Group | Id | Item | Qty | Unit | Low USD | Expected USD | High USD | Conf. |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: | --- |
| core | core.spindle | CNC spindle, 2.2 kW with VFD | 2 | ea | 4,000 | 5,000 | 6,000 | estimate |
| core | core.servo | Servo motor and drive set | 10 | ea | 8,400 | 12,000 | 15,600 | estimate |
| core | core.arm | 6-axis transfer arm, 20 kg, 1.3 m | 1 | ea | 19,600 | 28,000 | 36,400 | estimate |
| core | core.cobot | Assembly cobot, 10 kg | 4 | ea | 39,200 | 56,000 | 72,800 | estimate |
| core | core.loader | Vacuum sheet loader, 50 kg | 1 | ea | 6,300 | 9,000 | 11,700 | estimate |
| core | core.plc | PLC, industrial PC and I/O | 1 | lot | 5,200 | 6,500 | 7,800 | estimate |
| core | core.camera | Depth / vision camera | 6 | ea | 8,640 | 10,800 | 12,960 | estimate |
| core | core.sensors | Sensors: proximity, limit, temperature, load | 1 | lot | 2,800 | 4,000 | 5,200 | estimate |
| core | core.scanner | Safety area scanner | 2 | ea | 4,800 | 6,000 | 7,200 | estimate |
| core | core.extract | Dust collectors (2) and fume extractor (1) | 1 | lot | 10,150 | 14,500 | 18,850 | estimate |
| core | core.compressor | Compressor, dryer and 100 L receiver | 1 | lot | 2,940 | 4,200 | 5,460 | estimate |
| core | core.makeup | Make-up air unit, 5,200 m³/h, 75 % recovery | 1 | lot | 8,400 | 12,000 | 15,600 | estimate |
| core | core.cooling | Cooling unit / heat pump, 10 kW | 3 | ea | 16,800 | 24,000 | 31,200 | estimate |
| core | core.printer | 3D printer | 4 | ea | 8,960 | 11,200 | 13,440 | estimate |
| core | core.oven | Cure oven | 1 | lot | 5,600 | 8,000 | 10,400 | estimate |
| core | core.pnp | Pick-and-place and reflow | 1 | lot | 11,200 | 16,000 | 20,800 | estimate |
| core | core.form | Forming and welding set (press, bender, TIG) | 1 | lot | 6,860 | 9,800 | 12,740 | estimate |
| core | core.inspect | Inspection and test rig | 1 | lot | 5,950 | 8,500 | 11,050 | estimate |
| core | core.grip | Grippers and quick tool changers | 1 | lot | 4,480 | 6,400 | 8,320 | estimate |
| fab | fab.steel | Rack frame steel (1,216 kg × 1.50 / 3.00 / 4.50) | 1,216 | kg | 1,824 | 3,648 | 5,472 | estimate |
| fab | fab.labour | Fabrication labour: rack, gantry, trays, enclosures | 520 | h | 36,400 | 44,200 | 57,200 | estimate |
| fab | fab.gantry | Gantry rails, Z lift and R base | 1 | lot | 7,000 | 10,000 | 13,000 | estimate |
| fab | fab.trays | Trays (40) and tray racks | 1 | lot | 3,500 | 5,000 | 6,500 | estimate |
| fab | fab.enclosure | Tower module enclosures | 1 | lot | 8,400 | 12,000 | 15,600 | estimate |
| fab | fab.panels | Control panels | 1 | lot | 4,200 | 6,000 | 7,800 | estimate |
| fab | fab.fixtures | Fixtures and tooling | 1 | lot | 2,800 | 4,000 | 5,200 | estimate |
| elec | elec.main | Main switch and lockable door disconnect | 1 | lot | 1,440 | 1,800 | 2,160 | estimate |
| elec | elec.board | Main board, 48-way | 1 | ea | 2,400 | 3,000 | 3,600 | estimate |
| elec | elec.breakers | Circuit breakers (37, by rating) | 37 | ea | 888 | 1,110 | 1,332 | estimate |
| elec | elec.cable15 | Cable, 1.5 mm² (65 m) | 65 | m | 114.40 | 143.00 | 171.60 | estimate |
| elec | elec.cable25 | Cable, 2.5 mm² (179 m) | 179 | m | 429.60 | 537.00 | 644.40 | estimate |
| elec | elec.cable4 | Cable, 4 mm² (126 m) | 126 | m | 423.36 | 529.20 | 635.04 | estimate |
| elec | elec.cable6 | Cable, 6 mm² (16 m) | 16 | m | 74.24 | 92.80 | 111.36 | estimate |
| elec | elec.isolator | Lockable module isolator | 37 | ea | 1,110 | 1,406 | 1,702 | estimate |
| elec | elec.meter | Sub-meter | 37 | ea | 1,924 | 2,405 | 2,886 | estimate |
| elec | elec.psu | 24 V PSU (10 A + 4 A) | 2 | ea | 512 | 640 | 768 | estimate |
| elec | elec.estop | E-stop device (28 planned + 10 allowance) | 38 | ea | 1,368 | 1,710 | 2,052 | estimate |
| elec | elec.relay | Safety relay / controller | 1 | ea | 960 | 1,200 | 1,440 | estimate |
| elec | elec.contactor | Motive-power contactor | 37 | ea | 1,628 | 2,035 | 2,442 | estimate |
| elec | elec.misc | Lighting, network, 24 V wiring and tray | 1 | lot | 3,200 | 4,000 | 4,800 | estimate |
| elec | elec.solar | Roof solar, 4.8 kWp, fitted | 1 | lot | 4,800 | 6,000 | 7,200 | estimate |
| labour | lab.eng | Engineering and design labour | 90 | day | 45,000 | 63,000 | 81,000 | estimate |
| install | inst.commission | Installation and commissioning | 20 | day | 12,800 | 16,000 | 20,800 | estimate |
| allowance | allow.cert | Certification allowance | 1 | lot | 5,000 | 8,000 | 12,000 | estimate |
| | | **Subtotal (44 lines)** | | | **328,475.60** | **450,356.00** | **580,036.40** | |
| | | **Contingency, L1 20 %** | | | **65,695.12** | **90,071.20** | **116,007.28** | |
| | | **Total** | | | **394,170.72** | **540,427.20** | **696,043.68** | |

## 11. Open questions for the brief

1. **Ceiling (BL-03).** What is the fit-out ceiling including failed iterations, and what rework allowance should be carried? Until it is set, NEED-024 cannot pass or fail.
2. **Quotes.** Who gets quotes, and when? Every machine, electrical and frame price in T6 is a placeholder; the biggest three lines to quote first are engineering labour rate, cobots and fabrication labour.
3. **Labour.** Engineering and fabrication days, the shop rate and the design day rate are guesses here; the brief must give or confirm them.
4. **Run economics.** Electricity tariff, runs per year, maintenance reserve, consumables and tool wear per hour, and the stock scrap allowance.
5. **Kits per run and BOMs (doc 04).** Confirm the NEED-002 target (1 furniture kit, 5 drone frames, 1 humanoid link set) and give the stock material per kit.
6. **Scope choices that move the total.** 4 cobots or fewer; new or used transfer arm; is roof solar in the build cost; does the certification allowance count in the ceiling; are tax, duty and shipping in or out?
7. **Site service (BL-01) and skid (BL-02).** Does the 125 A → 160 A upgrade and the outdoor skid carry a separate price line? Today the electrical lines assume 125 A (37 circuits) and do not price a supply upgrade.
8. **Price basis and date.** Currency, tax treatment and the date prices are valid to; the material stock prices are Dec 2026 retail, not bulk.
