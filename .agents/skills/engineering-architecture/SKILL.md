---
name: engineering-architecture
description: Partition a product into functional subsystems, define interfaces and set engineering budgets.
---
# 4. Partition a product into functional subsystems, define interfaces and set engineering budgets.

Read ../engineering-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** requirements.csv, hazards.csv and brief.md.

## Procedure

1. Draw a labeled block diagram in the deliverable. Trace relevant loads, materials, energy, information and protective functions during use, storage, transport, failure and service.
2. Assign stable assembly and part numbers. For each mating pair specify mounting pattern, reference frame, clearances, electrical limits, pin numbering/view, protocol, timing, ownership and safe state as relevant.
3. Allocate relevant budgets, e.g. mass, envelope, pressure drop, heat, energy, tolerance and recurring cost. Sum in compatible units under explicit simultaneous load cases. Show remaining margin and sign of each overrun.

## Save in the revision folder

- architecture.md — Subsystem tree, state transitions, budgets, assumptions and decisions.
- interfaces.csv — id,side_a,side_b,type,limits,frame_or_pinout,safe_state,owner,revision,status

**Output checks:** Embed the labeled diagram in architecture.md; key states and budget rows to subsystem IDs, REQs and input sources. Show case totals, limits and signed margins. In interfaces.csv use one row per mating pair with both IDs, common datum or pin view, units and revision. Cross-check both ends against the diagram; block selection on mismatches or overruns.

Use matching templates in ../engineering-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Each interface has two agreeing sides and an owner. Resolve negative margins before component selection.

Run `python3 .agents/skills/engineering-process/project.py validate hardware/example/A engineering-architecture` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: engineering-sizing after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
