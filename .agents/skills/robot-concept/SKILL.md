---
name: robot-concept
description: For robotics projects only. Turn a robot idea into a concept brief and compare feasible designs.
---
# 1. Turn a robot idea into a concept brief and compare feasible designs.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** User request; ask for mission, people nearby, environment, constraints and intended quantity.

## Procedure

1. Describe one normal use cycle and one foreseeable misuse. Separate customer statements from guesses.
2. Compare at least two mechanisms and a buy/reuse option against cost, mass, fabrication access, service and hazards. Eliminate hard failures before scoring. Show the tradeoff that could reverse the choice.
3. Identify the cheapest safe experiment for the largest unknown. Record who chooses and why; do not commit purchases.

**Robotics check:** Compare reach or mobility, payload, autonomy and human proximity. Define who takes control after a fault.

**Evidence check:** State what changes from the baseline and the numerical result that would reverse your choice.

## Save in the revision folder

- brief.md — Mission, boundaries, exclusions, options, decision, unknowns and experiment with pass criterion.

### Required concept review submission

Submit a self-contained, revision-controlled brief.md using ../robot-process/templates/brief.md. A chat summary, slide deck, render or PDF alone fails. Keep all 13 numbered sections and six tables in order. Start each table section with its exact table, use one distinct first-column key per row and append explanation below. Follow the master’s control block rules. Link supporting files beneath concept/ by relative path. For a requested PDF, derive it from this same source and inspect pagination, table clipping and revision identity.

1. Establish the baseline and sponsor’s decision question. Cite the origin of each need; distinguish quoted constraints from estimates and design preferences. Describe a complete operating cycle, boundaries and foreseeable misuse.
2. Use A and B for distinct designs and BUY for purchase or reuse. Provide a labelled functional sketch per candidate (inline or linked). Show interfaces, flow and scale where relevant. Compare the same duty and volume. Record failed hard constraints and disqualify those options before ranking.
3. Populate at least five trade rows: cost, mass, fabrication access, service and hazards. Show source or calculation per estimate, units, uncertainty and any missing data. For weighted ranking declare scale anchors, direction, weights totaling 100%, arithmetic and sensitivity. If not scoring, justify the decision rule. Never substitute a zero for unknown data.
4. Give a numerical condition that reverses the recommendation. Connect the leading uncertainty to a safe, low-cost experiment with sample size, observable, threshold, abort criteria and pass/fail/inconclusive decisions. Keep planned work separate from results.
5. State the recommended option, rejected alternatives and residual risk. Without an owner decision write PENDING and the question for the owner; never infer approval. Reconcile every need ID to a handoff or justified exclusion. Recompute the comparison and open every sketch before submitting.

Use matching templates in ../robot-process/templates/. Link native files and raw evidence, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Owner has chosen a feasible direction. If requirements conflict, present the conflict instead of silently dropping one.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-concept` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-requirements after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
