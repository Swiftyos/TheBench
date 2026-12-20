---
name: robot-electronics
description: For robotics projects only. Develop KiCad schematics, PCB, wiring harnesses and board fabrication data.
---
# 7. Develop KiCad schematics, PCB, wiring harnesses and board fabrication data.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** interfaces.csv, sizing.md, hazards.csv, mechanical envelopes and manufacturer data.

## Procedure

1. Check rail limits, protection, fault states, power dissipation, grounding, decoupling, logic levels, connector orientation and test access. Define isolation and spacing from applicable requirements; do not guess safety distances.
2. In KiCad verify pin-to-pad mapping and footprints against drawings. Set supplier rules; run ERC and DRC and justify each exception. Check a STEP board in the mechanical assembly with plugs attached.
3. Create harness table with from/to pins, wire specification, length tolerance, terminal, tooling and labels. Plot Gerber and drill files, netlist, placement and assembly views. Reopen plots in a viewer; check scale, outline, holes, polarity, rotations, side and BOM references.

**Robotics check:** Check sensor plausibility, motor-driver fault reporting, brake control, independent protective circuits and power-up behavior with drives disabled.

**Evidence check:** For module-only builds distinguish harness review from PCB checks. Record behavior for each rail absent, both absent and reset, including possible backfeed.

## Save in the revision folder

- electronics.md — Source and plot paths, stackup, electrical checks, schematic and PCB revisions, ERC/DRC reports, waivers, viewer checks and inspection plan.
- wiring.csv — id,from_pin,to_pin,wire,length,tolerance,terminal,tool,label,test

**Output checks:** In electronics.md link revision-local KiCad sources, board STEP, ERC/DRC logs and waivers, Gerber/drill plots, netlist, placement and assembly views where applicable. Record independent fit and plot observations against manufacturer drawings. In wiring.csv use one conductor per ID, connector-qualified pins, units and a test criterion. Reconcile endpoints to interfaces and netlist; hold fabrication for missing evidence or unexplained violations. Distinguish module-only scope from unrun board checks; tabulate reset, missing-rail and backfeed states.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** No unexplained violations; pinout, protection and mechanical fit independently checked before fabrication. Do not energize a design from this skill.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-electronics` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-simulation after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
