---
name: engineering-sizing
description: Size components, materials and functional capacities before detailed design.
---
# 5. Size components, materials and functional capacities before detailed design.

Read ../engineering-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** architecture.md, interfaces.csv, requirements.csv and traceable material data and supplier ratings.

## Procedure

1. Identify the limiting requirement and failure modes. Draw the system boundary, loading and support conditions. Consider tolerance extremes, temperature, aging, misuse and transport. Name the quantity to be sized and set units before substituting numbers.
2. Choose the simplest valid model. For uniform axial stress use force / net area (100 N over 20 mm² = 5 MPa); this does not check bending, buckling or fatigue. For continuous heat flow through a uniform slab use thermal resistance = thickness / (conductivity × area); check contact and convection separately. Use other validated models for other functions and state their limits.
3. Compare candidate materials and purchased components using traceable ratings at service conditions, availability, fabrication limits and cost. Apply justified derating and safety factors without double counting. Show demand, capacity, units, margin and uncertainty. Independently check one bounding case and identify a physical validation test.

## Save in the revision folder

- sizing.md — REQ IDs, load cases, equations, numeric substitutions, source links, component candidates, rated vs demanded values, margins and model limits.

**Output checks:** In sizing.md tabulate each candidate against the limiting REQ by case. Include the boundary sketch, assumptions, equations with units, source page or curve and derating basis. Recompute one bound independently, report discrepancy and name a validation test. Withhold selection on missing service ratings or insufficient margin.

Use matching templates in ../engineering-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Worst credible cases fit ratings or return to architecture. Missing material data or ratings are unknowns, not passes.

Run `python3 .agents/skills/engineering-process/project.py validate hardware/example/A engineering-sizing` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: engineering-cad after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
