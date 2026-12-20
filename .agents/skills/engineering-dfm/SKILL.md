---
name: engineering-dfm
description: Review manufacturability, assembly access, yield and quality planning before CAM.
---
# 11. Review manufacturability, assembly access, yield and quality planning before CAM.

Read ../engineering-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** drawings.csv, bom.csv, hazards.csv, volume and actual shop capabilities.

## Procedure

1. Choose route per part for prototype and production. Ask supplier for limits, tooling and inspection capability. Review stock, setups, internal radii, thin walls, distortion, support removal, grain/layer orientation, finish allowance and datum transfer where applicable.
2. Walk assembly in order. Check tool clearance, common fasteners, keyed connectors, fixture access, service replacement and error-proofing. Estimate cycle, setup, yield and cost; compare with targets.
3. Map each critical characteristic to operation, gauge, frequency, acceptance limit and failure reaction. Review failure modes with operator and quality owner. Route changes back to drawings and BOM.

## Save in the revision folder

- route.csv — part_id,revision,op,process,setup,fixture,capability,cycle_time,owner,status
- control-plan.csv — feature_id,part_id,op,source_limit,method,gauge,frequency,reaction,owner

**Output checks:** In route.csv order operations per part revision, distinguish prototype and production in process, and cite shop capability and cycle units. In control-plan.csv map each critical feature to the same part/op and drawing limit, gauge, frequency and reaction. Link feasibility, cost/yield estimates and quality review in progress.csv. Hold unmatched features or unsupported tolerances.

Use matching templates in ../engineering-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Shop confirms feasibility and quality reviewer accepts the plan. No unmeasurable critical features.

Run `python3 .agents/skills/engineering-process/project.py validate hardware/example/A engineering-dfm` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: engineering-cam after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
