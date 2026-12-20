---
name: robot-cam
description: For robotics projects only. Prepare offline CNC CAM, additive print jobs or outsourced fabrication packs.
---
# 12. Prepare offline CNC CAM, additive print jobs or outsourced fabrication packs.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** Reviewed drawings, route.csv, control-plan.csv, actual machine, material, controller, fixture and tool data.

## Procedure

1. Branch by process. For CNC in FreeCAD CAM verify model revision, stock, setup orientation, work zero, units, holder and clamp geometry, tools, stickout, clearances, operation order and controller-specific post. Source cutting parameters from shop and tool data, never defaults by guess.
2. For printing in PrusaSlicer check printer profile, material, nozzle, layer direction vs load, supports, shrink fit and first article coupon. For outsourced jobs use supplier format and record version. Keep editable job, setup sheet and generated output separate.
3. Simulate stock removal or inspect sliced layers. Independently check posted output for units, bounds, offsets, rapids, collisions and controller compatibility. Record what the simulator cannot check. Require operator review, controlled prove-out and first article inspection before repeats.

**Robotics check:** Trace critical joint bores, shaft seats and mounting patterns to setup datums and post-machining inspection.

**Evidence check:** An STL is a slicer input, never a posted job. Check oriented extents and bed origin against CAD and mark output NOT RUN without the real machine profile.

## Save in the revision folder

- cam.csv — part_id,revision,process,machine,material,setup_sheet,source_job,post_or_profile,output,simulation,operator_review,proveout,first_article,status

**Output checks:** Use one cam.csv row per part revision and setup. Link separate editable job, setup sheet, versioned post/profile, process-specific output and simulation evidence. Record independent output checks, operator review, prove-out and first article evidence separately. Without verified machine inputs or applicable post/profile, withhold machine output and mark generation NOT RUN; block repeats without inspection. Trace joint datums to inspection and compare oriented extents and bed origin to CAD; never list STL as posted output.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Offline package reviewed for a specific machine. Missing setup or post blocks machine code. Never upload, start equipment or authorize a run.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-cam` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-assembly after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
