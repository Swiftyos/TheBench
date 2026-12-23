---
name: 003-eng-concepts
description: Develop exactly four competing whole-system hardware or robot concepts from a PRD, size every subsystem, run coupled models, and recommend a feasible baseline or a requirements revision.
---
# Which architecture survives the same tests?

Read prd.md, requirements.csv, sources.md, feasibility model and brief.md in the agreed revision folder (default hardware/<project>/<revision>/front-end/), or map equivalent supplied documents. Preserve reviewed inputs. Identify baseline and status. Resolve discrepancies before ranking. Missing mandatory limits or conditions go back to 002-eng-prd; any requested exploratory work stays provisional.

## Define the contest before calculating

Freeze shared load cases, payload, duty cycle, operating environment, currency, volume, reserves, uncertainty ranges, acceptance operators and verification rules. Declare scoring criteria, normalization anchors and weights summing to one before seeing results. Use maker priorities; label proposed weights. Never award points for violating safety or trade mandatory failures against preferences.

Map functions to alternative physical principles and arrangements. Assemble exactly four coherent architectures C1–C4, including a credible conventional reference. Explain the distinct design bet, causal advantage and likely failure of each. Change meaningful mechanisms or system boundaries, not colors, brands or parameter values. For a dog, possible bets are distributed low-ratio drives, remotely transmitted proximal drives, compact high-ratio joints and compliant series-elastic drives. Do not force these if the brief suggests better splits. Keep mandated features common. If four viable options are unlikely, still examine four hypotheses and show why any fail.

## Give each concept the same engineering depth

1. Draw the functional chain and physical arrangement. Trace energy, forces, signals and failure states. Inventory every subsystem, including shared ones. For a dog consider body, legs/feet, joints, transmissions, actuators, sensing, control software, compute, communications, pack/protection, distribution, heat removal, harness, enclosure, safety, charging, assembly and service. Adapt to the product.
2. For each subsystem list function, candidate implementation, quantity, inputs/outputs, mating interfaces, allocated requirements, mass, cost, power, envelope, ratings, margins, source or assumption, failure mode and verification. Check both sides of mechanical, electrical, timing and data interfaces. Document shared designs once but include their contributions and checks in every total.
3. Build one runnable parameterized model with separate concept inputs, not four unrelated spreadsheets. Show equations, units, source IDs, component data at operating point and domain limits. Calculate each applicable case including transients, tolerances and faults. Check integration space, center of mass, stiffness, strength, stability, losses, supply and cooling, latency, availability, fabrication and servicing. A missing property is unknown, not zero.
4. Close coupled budgets. Start with guessed system mass, size loads and drives, update structure, energy storage and cooling, sum all parts, and repeat. Declare convergence tolerance, iteration cap, residuals and discrete component changes. Check physical feasibility after convergence. Flag oscillation, runaway or unavailable parts as unresolved; never report a guessed mass as the result.

### Quadruped modeling example (use only where relevant)

- Derive foot forces from force and moment balance for actual contacts, acceleration and terrain. Check traction and reach. Sweep body poses and gait phases; compute joint torque from JᵀF plus link gravity and inertial terms without double counting. Include swing inertia and reflected drive inertia. Model drop energy mgh with stopping travel and force profile; energy alone does not give peak force.
- Map torque and speed through ratio, direction-dependent efficiency and transmission limits. Check simultaneous torque-speed points, RMS current and heating over duty, peak duration, gear shock and backdrivability. Compare with real motor curves and thermal derating, not stall torque alone.
- Integrate electrical power over the cycle including control and idle loads, losses and realistic regeneration limits. Runtime in hours = usable Wh / average W. Check pack sag, peak current, protection, temperature and reserve separately. Evaluate stability using a criterion valid for the gait; static support polygons alone cannot certify dynamic motion. Identify noise or durability claims needing tests.

## Audit and decide

Run the model. Check unit consistency, parts sums, energy balance, convergence and at least one critical result by an independent calculation. Compare to measured reference hardware under matched conditions; explain discrepancies. Sweep pivotal inputs individually and in plausible adverse combinations. Show crossover points, sensitivity to weights, and uncertainty that changes eligibility or ranking. Identify what requires simulation or a bench test. Document failures and NOT RUN checks honestly.

Write concepts.md with the verdict first, side-by-side results, four design dossiers, subsystem and interface tables, model method and checks, risks, sources and assumptions. Save runnable model, inputs, reproduction command and generated results under concepts/. Include concepts/compliance.csv with one row per REQ-ID × concept: case, prediction/range, limit, target, unit, signed margin (positive is favorable), status, evidence and next test. Distinguish predicted pass, fail and unknown from verified evidence. A missed aspiration can coexist with a passed limit.

Reopen the files and check full four-way coverage, identical baselines, consistency with model outputs and every mandatory failure. Rank only eligible options; mandatory unknowns prevent an unconditional recommendation. If none qualify, say so. Identify the nearest contenders for learning only, quantify gaps, and send proposed changes back for PRD review. Never rewrite the PRD to make a winner.

Name a baseline and challenger where justified, or recommend no selection. End with the cheapest discriminating experiments, expected observations, numerical stop/go criteria, cost/time estimates and decision each would change. Ask for a selection before detailed architecture, CAD or procurement. No design study constitutes build or safety approval.
