---
name: robot-release
description: For robotics projects only. Audit the production technical data pack and manage engineering changes.
---
# 16. Audit the production technical data pack and manage engineering changes.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** All scoped artifacts, approvals, pilot.md, issues.csv, standards.csv and customer delivery rules.

## Procedure

1. Freeze candidate revision. Inventory editable sources, neutral exports, drawings, BOMs, supplier specs, CAM, fixtures, firmware, calibration, assembly, tests, risk file, compliance evidence, labels, manuals, service and packaging. Separate public from restricted supplier files; check redistribution rights.
2. Resolve every file and revision, hash actual files with SHA-256, reopen a clean copy and reproduce one build path from BOM to final inspection. Exclude manifest from its own hash list. Check unresolved issues, deviations, signatures and approvals against this exact baseline.
3. Prepare disposition for named engineering, safety/compliance, manufacturing and quality authorities. Only humans authorize production. For changes issue an ECO with reason, affected IDs, old/new revision, stock disposition, effective serial, retest scope and approvals. Preserve prior baseline.

**Robotics check:** Freeze compatible firmware, controller settings, joint limits, calibration records, robot description and approved recovery procedure with the mechanical revision.

**Evidence check:** Hash progress and all raw evidence before recording release. Exclude the manifest and subsequent invocation log. Audit a fresh extraction and show which higher levels are blocked.

## Save in the revision folder

- manifest.csv — part_or_doc,revision,path,sha256,owner,approval_ref
- release.md — Scope, exclusions, trace audit, reproducibility, outstanding blockers, approval references, effectivity and change log.

**Output checks:** In manifest.csv list one frozen file per relative path with revision, owner, SHA-256 of actual bytes and available approval reference. Exclude manifest.csv and invocations.jsonl. In release.md trace a clean-copy build, exclusions, deviations, effectivity, ECOs and human decisions to evidence. Recheck hashes after final edits. Missing files, mismatches or unmet gates mean BLOCKED; otherwise report at most READY FOR HUMAN REVIEW. Include matched control and mechanical baselines, frozen progress.csv and raw evidence; exclude the later invocation log. Identify blocked higher levels.

For production, require a genuine production-review.md supplied by the designated authority, identifying baseline, scope, effectivity, decision, date, signatory, conditions and original evidence. Include it and pilot-results.csv in manifest.csv. Never generate a substitute approval.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Report BLOCKED or READY FOR HUMAN REVIEW only. Never sign, certify, publish or initiate production.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-release` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Hand the candidate to the designated human authority. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
