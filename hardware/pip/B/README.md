# Pip B / engineering review · 20 December 2026

A single-axis desk companion. Open media/Pip.png for the concept, drawings.pdf for nominal fits, cad/Pip.step for the assembly. This is a digital prototype, not build authorization. Physical work has NOT been performed. The ESP32 sketch is locked. Reference motor geometry is not a supplier model.

## Reproduce in a scratch copy
- Run model.py from this directory with FreeCAD 1.1.1 Python (FreeCAD and Part modules available). Edit the dimensions in that script, not the generated static solids. Check dimensions.csv, sweep.csv and exceptions.
- python3 loads.py regenerates the inverse dynamics study. python3 drawing.py needs CairoSVG; drawing callouts are manually authored, update alongside CAD.
- g++ -std=c++17 firmware/check.cpp -o test-motion && ./test-motion
- arduino-cli compile --fqbn esp32:esp32:esp32 firmware/Pip (Arduino-ESP32 4.0.0). Compile only. No upload.
- Blender 4.2: blender -b --factory-startup --python-exit-code 1 -P render.py -- --preview (omit --preview for final).

Review issues.csv and tests.csv before proceeding. Follow the robot-process tracker; no human approver is presumed. See assembly.md and electronics.md for open integration work.
