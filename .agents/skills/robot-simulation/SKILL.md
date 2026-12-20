---
name: robot-simulation
description: For robotics projects only. Run structural FEA, thermal or CFD studies and robot dynamics checks against requirements.
---
# 8. Run structural FEA, thermal or CFD studies and robot dynamics checks against requirements.

Read ../robot-process/SKILL.md first. Use one project and revision. For a standalone request, check the actual prerequisites rather than assuming earlier phases passed.

**Inputs:** cad.md, sizing.md, requirements.csv and hazard load cases.

## Procedure

1. Choose studies by decision, not tool availability. Write predicted range, comparison quantity, acceptance rule and convergence criterion first. Record input revision, solver version, assumptions and run files.
2. For FreeCAD FEM/Gmsh/CalculiX check material, constraints, contacts, load paths, reactions and deformation. Refine the mesh and compare the quantity of interest; flag singular peaks. For OpenFOAM document fluid, boundaries, heat sources, domain, mesh, mass/energy balances and monitored outputs, not residuals alone.
3. For MuJoCo or Gazebo check units, frames, positive physical inertias, joints, limits, friction and control rates. Sweep loads and time steps; compare static torque to sizing. For each study record sensitivity, error versus hand check and physical validation still needed.

**Robotics check:** Compare the same joint trajectory in the CAD and physics models. Inspect contact penetration and actuator saturation before trusting motion.

**Evidence check:** Report the smallest margin after adverse placement as well as nominal. Separate imposed motion from measured actuator response.

## Save in the revision folder

- simulation.md — Requirement, purpose, inputs, model files, solver logs, convergence table, comparison, result, limitations and next experiment per study.

**Output checks:** In simulation.md give each study a REQ, decision, predicted range and acceptance rule. Link versioned model, inputs, solver log and raw outputs. Tabulate refinement versus measured quantity with units, change and convergence threshold; compare to an independent bound and identify the physical test still needed. No run: NOT RUN. Missing outputs or failed convergence: INCONCLUSIVE. Report matched trajectory errors, saturation, penetration and nominal/adverse minima; distinguish imposed motion from actuator response.

Use matching templates in ../robot-process/templates/. Keep the listed filenames and CSV headers exactly; use Markdown for .md files. Save supporting files under this revision and link native files and raw evidence by relative path, not just screenshots. If a tool is unavailable, save the plan and mark the affected check NOT RUN.

**Review gate:** Independent check agrees within justified bounds. Nonconvergence or missing outputs means inconclusive. Simulation alone never validates real protective functions.

Run `python3 .agents/skills/robot-process/project.py validate hardware/example/A robot-simulation` from the workspace root with the actual revision path. Report files, check results, holds and proposed status to the coordinator for progress.csv; do not edit the tracker. Next: robot-drawings after review. If blocked, name the missing decision or evidence and ask one specific question. Never claim a human approval.
