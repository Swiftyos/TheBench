---
name: robot-sizing
description: For robotics projects only. Size robot actuators, drives, power and structural loads before detailed design.
---
# 5. Size robot actuators, drives, power and structural loads before detailed design.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** architecture.md, interfaces.csv, requirements.csv and traceable vendor curves.

## Procedure

1. List load cases including link self-weight, acceleration, braking and credible jams. Draw the free body and define axes. Use SI internally. For a horizontal point load only, torque = m g r; 1 kg at 0.30 m gives about 2.94 N m before link weight or dynamics.
2. For a reduction G = motor speed/output speed, check motor speed = G × output speed and motoring torque ≈ load torque/(G × efficiency). Include inertia and losses separately without double counting. Compare peak duration and RMS duty against actual speed/thermal ratings, not stall torque.
3. Build a power and energy balance at voltage extremes, including conversion losses, inrush, regeneration, wire limits and derating. Document source, uncertainty and chosen margin for every limit. Independently check units and a bounding case.

**Robotics check:** Check holding and backdrive loads on loss of power and reflected inertia across joint configurations.

**Evidence check:** Separate overturning moment from axis torque. Give an independent load bound and withhold component acceptance without continuous curves.

## Save in the revision folder

- sizing.md — REQ IDs, load cases, equations, numeric substitutions, source links, component candidates, rated vs demanded values, margins and model limits.

**Output checks:** In sizing.md tabulate each candidate against the limiting REQ by case. Include the boundary sketch, assumptions, equations with units, source page or curve and derating basis. Recompute one bound independently, report discrepancy and name a validation test. Withhold selection on missing service ratings or insufficient margin. Include per-axis peak duration and RMS duty at speed, reflected inertia, holding load, separate overturning check and rail balance; require continuous curves.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Worst credible cases fit ratings or return to architecture. Missing curves are unknowns, not passes.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-sizing` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-cad after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
