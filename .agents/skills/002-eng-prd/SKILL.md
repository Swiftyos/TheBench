---
name: 002-eng-prd
description: Turn a maker brief into an evidence-backed product requirements document (PRD) for hardware or robotics, with feasibility calculations, acceptance tests and a decision on entering concept design.
---
# Is the right problem specified, and could it be solved?

Read brief.md and any supplied evidence in the agreed folder (default hardware/<project>/<revision>/front-end/). Identify revision and unresolved decisions. Accept equivalent external briefs; preserve originals and map their IDs. If mission, safety boundary or hard priorities are missing, return to 001-eng-brief. Unconfirmed inputs permit a clearly marked exploratory draft only. Never overwrite reviewed evidence.

## Research before specification

1. Turn each decision-critical unknown into a question and state what finding would change the decision. Investigate user evidence and alternatives including doing nothing, comparable products under comparable conditions, relevant technical literature and measured builds, supplier data, cost and availability, failure reports, and applicable safety rules for the actual use and jurisdiction. Seek contrary evidence. For robots include foreseeable uncontrolled motion, pinch, battery, communications loss and privacy where relevant.
2. Open original sources. Prefer primary measurements, datasheets, official texts and current supplier listings to summaries. Record SRC-###, title, publisher, date/version, URL or local path, access date, page/table, exact supported claim, conditions and limitations in sources.md. Cross-check pivotal claims independently where possible. Explain conflicting figures; do not average incomparable tests. A listing is not measured performance. Flag paywalls, missing evidence and uncertain applicability for qualified review. If research is unavailable say NOT RESEARCHED and identify blocked decisions. Never invent interviews, citations, test results or legal conclusions.
3. Establish common scenarios and load cases LC-###: nominal, sustained worst use, transient peak and credible fault. State environment, payload, duty fractions, boundary conditions and reserves. Use a shared assumptions table ASM-### with units, low/base/high, provenance (measured, vendor, calculated, proposed or unknown), confidence and how to retire uncertainty.

## Model the feasible range, not a winning design

Build a reproducible first-order model in feasibility.py or an equivalent inspectable workbook. Record inputs, equations, units, validity limits, run instructions and outputs. Derive bounds before setting thresholds. Model relevant coupled budgets: geometry/load/strength, total mass including fasteners and contingency, energy versus peak supply, heat, timing, cost at stated quantity and build effort. Omit irrelevant disciplines with a reason. Distinguish payload from self-mass and spend on the first build from recurring parts cost.

For a quadruped, bound stance force from loaded mass, acceleration and support distribution; estimate joint moments from perpendicular lever arms across postures. Bound usable pack energy from duty-weighted electrical draw × mission time plus losses/reserve counted once. Vary mass, speed, support count and duty cycle. Check whether required torque at speed, pack mass and runtime could coexist using real reference ranges. A reference architecture is a hypothesis, not a requirement. Leave detailed topology and component optimization to 003-eng-concepts.

Run and check units, totals, edge cases and at least one independent hand estimate or measured benchmark. Show sensitivity, break-even limits and which assumptions reverse feasibility. If no overlap exists, quantify the smallest useful relaxation options and ask the maker; never quietly weaken a limit. Report unrun work as NOT RUN.

## Write the decision package

Save prd.md with a decision summary first: proceed to comparison, investigate, revise or stop; decisive evidence, main uncertainty, and what would change the call. Then include:

1. User need, alternatives, research synthesis with inline source IDs, scope, exclusions and intended build scale.
2. Operating scenarios, load cases, system boundary and required external interfaces. Include safety, misuse, maintainability and safe failure behavior.
3. Complete normative requirements table, also saved as requirements.csv from the same data. Fields: REQ-ID, NEED-ID or derived rationale, scenario/load case, single shall statement, priority, operator, acceptance limit, target, unit, conditions, evidence IDs, verification ID, owner role, gate. Define mandatory versus negotiable. For lower-is-better a maximum is the limit; a target is not a second hard gate. Express binary requirements as observable outcomes.
4. Verification matrix: TEST-ID, linked REQ-IDs, method (analysis, inspection, demonstration or test), setup, sample/repeats, instruments and uncertainty, pass rule, evidence expected and stage. Distinguish prediction from eventual proof. Include risk register with cause, consequence, mitigation, residual uncertainty and stop criteria.
5. Feasibility results, margin ranges, assumptions, preliminary budget, prototype milestones, cheapest disproof experiments, spend limits, dependencies and open decisions. For commercial/investment work also analyze demand evidence, sourcing, regulations, manufacturing yield, service, channel pricing, margins, cash scenarios, break-even and funding gates. For a one-off focus on maker cost, time and tools instead.
6. Source index, model links, revision history and review record. Link sources.md and the runnable model. Keep essential conclusions in the PRD itself.

Read back all outputs. Check unique IDs, coverage of every need and mandatory test, consistent inequalities, source support, totals and matching CSV. Report gaps, not false completeness. Block baseline approval for unresolved mandatory thresholds, critical evidence gaps or incompatible limits. Request maker review of requirements, cases and allowed trade-offs. Record approval only with actual dated evidence. Hand the same revision, assumptions, test rules and budgets to all four concepts. A PRD review does not authorize fabrication.
