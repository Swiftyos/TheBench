---
name: robot-assembly
description: For robotics projects only. Write assembly work instructions, station checks and a serialized build traveler.
---
# 13. Write assembly work instructions, station checks and a serialized build traveler.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** bom.csv, drawings.csv, wiring.csv if used, route.csv, hazards.csv and control-plan.csv.

## Procedure

1. Order subassemblies by access and dependency. For each step name parts, quantities, orientation, view, tools, fixture, isolation, PPE and prerequisite inspection. Keep stored energy controlled. Separate powered commissioning from unpowered assembly.
2. State fastener grade, lubrication, torque with source and tolerance, locking method and cure times where required. Never invent torque. Include cable strain relief, polarity and routing. Give a measurable check and stop/rework path before concealed features are covered.
3. Prepare a blank traveler for serial/lot, operator, calibrated equipment, actual readings, firmware ID, deviations and signoff. Ask a second builder to follow the instructions without verbal hints; capture corrections.

**Robotics check:** Document safe restraint of gravity-loaded axes, reference alignment, encoder zero and harness slack before commissioning.

**Evidence check:** Include restraint, isolation and hidden joint checks on the traveler before covers. Do not populate actuals from CAD.

## Save in the revision folder

- assembly.md — Illustrated sequence, station inputs, precautions, inspection holds, rework and commissioning handoff.
- traveler.csv — serial,step,part_lot,revision,tool_id,expected,actual,operator,date,deviation,status

**Output checks:** In assembly.md number illustrated steps and cite BOM items, drawings and torque sources. Specify hold criteria and recovery before each closure. Key blank traveler.csv rows to those steps with revision and expected limits including units; leave actuals and signoffs empty. Link walkthrough findings in progress.csv. Hold affected steps on missing specifications or safeguards. Include traveler holds for restraint, isolation, alignment, encoder reference and harness clearance before covers.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Dry walkthrough accounts for all BOM items and exposed risks. A blank traveler is not build evidence.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-assembly` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-verification after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
