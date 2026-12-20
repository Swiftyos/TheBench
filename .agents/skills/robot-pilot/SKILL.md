---
name: robot-pilot
description: For robotics projects only. Evaluate a limited pilot build and production process readiness.
---
# 15. Evaluate a limited pilot build and production process readiness.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** Reviewed candidate package, tests.csv, issues.csv, control-plan.csv and authorized pilot scope.

## Procedure

1. Agree pilot quantity, representative materials, tooling, operators, inspection plan and exit criteria with manufacturing and quality. Keep pilot authorization separate from volume release.
2. Collect first article report, completed travelers, lot traceability, cycle times, scrap, rework, supplier deviations and end-of-line results. Calculate first pass yield = units passing without rework / units entering. Report counts; small samples do not prove capability.
3. Compare actual costs and times to targets. Resolve deviations through change control, repeat affected inspections and tests. Check packaging, shipping, service spares, labeling and field-return handling.

**Robotics check:** Track calibration spread, backlash, joint friction, harness damage and end-of-line motion failures by serial number.

**Evidence check:** Zero entries means undefined yield, not 0% or 100%. Only create pilot-results.csv from actual serialized observations, never from a simulated run.

## Save in the revision folder

- pilot.md — Authorization reference, lot range, build configuration, evidence paths, yield arithmetic, cost, findings, corrective actions and disposition.

**Output checks:** In pilot.md separate authorized scope and exit criteria from observations. Link first article, travelers, lots, deviations and end-of-line records by serial. Reconcile entrants, first-pass counts, rework and scrap; show yield arithmetic, time and cost deltas and retest evidence. Zero entrants means undefined yield. Without authorized build evidence save only the plan and block acceptance. Create pilot-results.csv only for actual serialized observations; reconcile calibration, backlash, friction, harness and motion results to pilot.md.

For a real production pilot also submit pilot-results.csv, one row per observed unit: serial,revision,lot,first_pass,rework,final_result,traveler_path,raw_path. Reconcile to pilot.md and include in the manifest. No observations means no results file and production remains blocked.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Manufacturing and quality reviewers accept reproducibility and closure evidence. A prototype alone cannot pass.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-pilot` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-release after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
