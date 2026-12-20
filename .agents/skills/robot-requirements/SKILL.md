---
name: robot-requirements
description: For robotics projects only. Write measurable robot requirements and a verification matrix.
---
# 2. Write measurable robot requirements and a verification matrix.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** brief.md and owner decisions.

## Procedure

1. Give each requirement one stable REQ ID, source and shall statement. State conditions, limit, unit, tolerance and test method. Avoid words like fast or durable without numbers.
2. Cover payload at reach, duty and life, power, environment, accessibility, safety, service, target cost at volume and end of life. Mark unconfirmed targets TBD.
3. Plan inspection, analysis, demonstration or test and identify equipment and acceptance rule before design. Example only: at 0.30 m reach with 1 kg tip mass, measured static sag ≤ 2 mm after 60 s.

**Robotics check:** Specify operating envelope, positioning repeatability, maximum payload at reach, duty cycle and stopping behavior under defined loads.

**Evidence check:** Create separate tests for nominal geometry, adverse tolerance and as-built measurements. Never treat the CAD round-trip tolerance as a fabrication limit.

## Save in the revision folder

- requirements.csv — id,source,shall,conditions,limit,unit,method,owner,status

**Output checks:** requirements.csv is the verification matrix. Use one unique REQ per row; cite the brief passage or dated decision in source, put tolerance and acceptance bounds in limit, and name equipment and decision rule in method. Check every need against its rows and link owner confirmation. Keep unsupported limits TBD; block review on critical gaps. Separate nominal, adverse and as-built checks in method for each applicable load and pose; specify stop conditions.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Each need maps to a measurable requirement. Owner confirms limits; no unresolved critical target.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-requirements` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-standards after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
