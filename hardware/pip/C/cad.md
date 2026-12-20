# Coordinates and fit
FreeCAD. Origin at base centre on desk. X right, Z up, front −Y. Hinge at (0,0,101) mm; positive Y rotation clockwise as viewed from front. Neutral face horizontal. P01/P02 fixed; P03 turns. No geometric hard stops. See model.py and dimensions.csv.

Top = 44 − 45 sin(15°) − 27.5 cos(15°) = 5.79 mm (rectangle bound); side 9.42. At ±15°, a 2 mm upward placement error leaves only 3.79 before dimensional error. P01 4.6 slot vs 4 plate gives 0.6 total clearance. Assuming ±0.2 each gives 0.2 minimum, not a measured capability. P02 25 x 13 opening and offset are provisional. Measure the tab span, output centre, protrusion and cable exit before detailing holes. Check 10 mm face gap against actual horn stack; optical backing film 0.2 and spacer 0.8 nominal. Fasteners, adhesives, harness, guards, mounting tabs and electronics are not represented. REF parts are not to manufacture.

C: model.py generates cad/Pip.FCStd and cad/Pip.step; the source controls static solids, not an assembly solver. See sizing.md for mass. Combined centre of gravity unknown until mount and harness are defined.
