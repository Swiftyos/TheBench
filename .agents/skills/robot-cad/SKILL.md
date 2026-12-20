---
name: robot-cad
description: For robotics projects only. Design parametric parts and assemblies in FreeCAD or CadQuery and check fits.
---
# 6. Design parametric parts and assemblies in FreeCAD or CadQuery and check fits.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** architecture.md, interfaces.csv, sizing.md and supplier dimensions.

## Procedure

1. Set origin, axes, units and named parameters. Model a simple layout first. Build editable parts keyed to stable part numbers; constrain sketches and document intentional freedoms. Use supplier envelopes with keepouts.
2. Ground one assembly reference. Add intended joints, limits and fasteners. Check available degrees of freedom, full travel, cable bends, tool access, assembly sequence and interference at endpoints and intermediate poses.
3. Calculate worst-case fits, e.g. minimum clearance = smallest opening minus largest mating envelope. Check material density, mass and centre of gravity. Save native sources plus STEP per part and top assembly; reopen exports independently and measure a known dimension.

**Robotics check:** Verify parent–child link frames, positive joint directions, stops and swept envelopes including harnesses. Compare a known pose against the motion model.

**Evidence check:** Drive the sweep and cutouts from one named pivot. Assert both nominal and adverse margins and list every omitted obstruction.

## Save in the revision folder

- cad.md — Part and assembly IDs, revisions, paths to native and STEP files, units, fit stack, mass, joints, collision results, export checks and exceptions.

**Output checks:** In cad.md index each part and assembly revision to editable native files and STEP exports. Record rebuild and independent reopen results with expected/measured dimension, units and export tolerance. Show fit extrema, mass basis, centre of gravity and pose or mounting checks with measured gaps. Block verification for missing geometry, failed round-trip or unresolved clashes. Link joint frames and cutouts to the same pivot; report nominal and adverse sweep minima, omitted obstacles and known-pose error.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Geometry rebuilds and round-trips; interfaces, fit and motion reviewed. A render, mesh or script not run is not a verified assembly.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-cad` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-electronics after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
