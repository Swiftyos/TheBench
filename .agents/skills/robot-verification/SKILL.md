---
name: robot-verification
description: For robotics projects only. Plan and evaluate prototype, first article and validation tests with traceability.
---
# 14. Plan and evaluate prototype, first article and validation tests with traceability.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** requirements.csv, hazards.csv, control-plan.csv, assembly.md and actual configuration.

## Procedure

1. Write test ID, requirement and hazard links, configuration, sample rationale, calibrated equipment, uncertainty, conditions, limits, abort criteria and approved safe method before testing. Distinguish design verification from intended-user validation.
2. Request qualified human execution with required safeguards. Capture raw files, serials, measured values and anomalies. Compare against the predeclared rule including uncertainty. Mark missing data NOT RUN, ambiguous results INCONCLUSIVE, never PASS.
3. Log failures with containment, root cause, change revision and repeat/regression tests. Retain failed evidence. Trace each requirement and control forward to a result and each result back to its source.

**Robotics check:** Plan reviewed tests for positioning, repeatability, controlled stops, power interruption, sensor faults and recovery. Never assume simulation proves protective performance.

**Evidence check:** Use serial virtual for analytical tests. For each physical result require a separate serialized traveler and raw readings. Check that copied results were rerun for the current revision.

## Save in the revision folder

- tests.csv — test_id,requirement_id,hazard_id,serial,revision,method,conditions,sample,limit,uncertainty,abort,raw_path,actual,result,reviewer
- issues.csv — issue_id,test_id,containment,cause,change,retest,owner,status

**Output checks:** In tests.csv separate planned criteria from measured results by test, revision and sample. Link raw readings and calibration evidence; check REQ and hazard links both ways. Use NOT RUN for missing data and INCONCLUSIVE for ambiguous comparisons. In issues.csv link each failure to its original test and retained evidence, owner, corrective revision and retest ID. Block closure without signed repeat evidence. Use serial virtual only for analysis; require current-revision raw data and a matching serialized traveler for each physical result.

If there are no findings, keep the issues.csv header and save issues-none.md with separate Scope:, Reviewer:, Date: and Evidence: lines (one space before each value). State pending if unreviewed; never invent sign-off. Include the note in the manifest.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Critical tests and intended-use checks passed on representative units with signed evidence. No unresolved safety failures.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-verification` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-pilot after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
