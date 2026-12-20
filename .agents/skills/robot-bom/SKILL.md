---
name: robot-bom
description: For robotics projects only. Create a hierarchical engineering BOM, production BOM and costed procurement list.
---
# 10. Create a hierarchical engineering BOM, production BOM and costed procurement list.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** Assembly tree, drawings.csv, CAD quantities, electronics.md if applicable, vendor quotes and batch size.

## Procedure

1. Keep one row per parent/item/variant. Match part IDs, revisions, assembly balloons and populated board references. Include hardware, harnesses, finishes, labels, consumables, packing and test accessories. Separate make, buy, phantom and do-not-fit items.
2. Expand from top quantity through each parent, multiplying along each path and summing shared parts. Example: 3 robots × 2 wheels × 4 screws = 24 screws before spares. Reject cycles, missing children, duplicate items and unit conflicts. Do not count purchased assemblies and their internal parts twice.
3. Separate engineering quantities from production losses, stock, minimums and pack rounding. Record MPN, approved alternates, supplier, quote date, currency and lead time. Calculate lot cost and cost per good unit including labor, testing, scrap, freight and tooling separately. Never treat unknown cost as zero.

**Robotics check:** Match actuator, reducer, encoder, brake and harness variants to each axis. Include mating connectors and calibration fixtures.

**Evidence check:** Reconcile guards and commissioning fixtures as well as visible parts. Distinguish a candidate kit description from a verified manufacturer number.

## Save in the revision folder

- bom.csv — parent,item,part_id,revision,description,variant,make_buy,qty_per,unit,refs,drawing_or_spec
- buy.csv — part_id,revision,mpn,alternate,supplier,quote_date,currency,unit_cost,required,stock,allowance,moq,pack,order_qty,extended_cost,lead_time,status

**Output checks:** In bom.csv enforce unique parent/item/variant rows and link each revision to its drawing or spec. In buy.csv aggregate demand per procurement variant; cite dated quotes and show stock, allowance, MOQ, pack rounding and extended cost. Link lot and per-good-unit calculations and one-build reconciliation in progress.csv. Block on cycles, discrepancies or unverified sourcing; leave unknown costs explicit. Reconcile axis variants, mating hardware, guards and fixtures; never enter a kit description as a verified MPN.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Reconcile one build manually to CAD, PCB and drawings. Resolve unapproved substitutions and sourcing gaps before release. No ordering.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-bom` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-dfm after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
