---
name: robot-standards
description: For robotics projects only. Determine applicable standards, free references, product hazards and review obligations.
---
# 3. Determine applicable standards, free references, product hazards and review obligations.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** brief.md, requirements.csv, intended markets, workplace vs consumer use, supply date and product category.

## Procedure

1. Read references.md beside the robot-process skill. Separate law, contract, consensus standard, guidance and internal convention. Verify scope, edition, amendments, effective date and exact clause from an authorized copy. Log unavailable text as BLOCKED, never infer clauses.
2. Review transport, assembly, setup, normal operation, faults, unexpected restart, servicing and disposal. Consider crush zones, tip-over, heat, battery faults, stored energy, remote motion and loss of control. Record affected people, severity, likelihood and rationale before and after controls.
3. Prefer elimination or redesign, then protective measures, then instructions. For each hazard add a control requirement and test; identify competent reviewer. Revisit after every change, incident or failed test.

**Robotics check:** Classify industrial, mobile, service or other robot use before choosing standards. Evaluate human access during teaching, recovery and maintenance.

**Evidence check:** Check that every hazard points to a test of the same requirement and that the test names the hazard back. A supplier specification is not a safety standard.

## Save in the revision folder

- standards.csv — id,market,kind,document,edition,source_url,access_date,scope,clause,requirement_id,evidence,owner,status
- hazards.csv — id,mode,person,hazard,initial_risk,control,requirement_id,test_id,residual_risk,reviewer,status

**Output checks:** In standards.csv cite a dated authoritative source per applicability decision; record amendments and effective date in edition or scope. Link clause evidence to a REQ; mark inaccessible clauses BLOCKED. In hazards.csv give one mode/person/control trace per row with justified before/after risk, REQ, planned test ID and reviewer. Check coverage in both directions; hold unsafe work pending review. Record robot class and access modes; reconcile each hazard/test pair against the same REQ when tests.csv exists.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Qualified reviewer confirms applicability and safe scope for the next activity. Missing mandatory evidence blocks release; unresolved serious risk blocks affected physical work.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-standards` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-architecture after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
