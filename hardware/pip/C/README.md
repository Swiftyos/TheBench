# Pip C · digital review only · 2026-12-20
Open drawings.pdf and cad/Pip.step. B remains unchanged. C lowers the pivot 4 mm. This is not a build pack. No motor output, pilot or manufacturing approval.

Use the companion 37-skill bundle. From its extracted root run python3 skills/robot-process/project.py audit /path/to/Pip-C --level digital. Repeat with physical or production to see the approval hold. invocations.jsonl uses local route sequence references (not platform IDs); compare them with the skill calls in this conversation. These are self-reports, not authentication. See progress.csv and issues.csv. No gate accepted.

Reproduce only in a scratch copy. Run model.py using FreeCAD 1.1.1 Python, then python3 mesh_check.py and python3 loads.py. Use python3 drawing.py with CairoSVG for the reference drawing. Run g++ -std=c++17 firmware/check.cpp -o check && ./check and arduino-cli compile --fqbn esp32:esp32:esp32 firmware/Pip with core 4.0.0. Do not upload. Digital checks T1–T3 and T9 only; all bench procedures await qualified review.
