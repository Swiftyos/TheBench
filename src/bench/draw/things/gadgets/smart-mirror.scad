// Smart mirror
// also: magic mirror, mirror display, talking mirror, bathroom mirror display
// A screen with a mirror on its face, in a wooden frame. It wakes up when you stand in front, and shows the time, the weather and your day.
place("wall");
width = 380;      // how wide the mirror is
height = 560;     // how high the mirror is
depth = 58;       // how deep the frame is
board = 30;       // how wide the frame's edge is
w = max(width, 300); h = max(height, 380); d = max(depth, 50); iw = w - 2*board; ih = h - 2*board; f = -d/2; m = h/2;
module shown() { translate([-iw*0.42, ih*0.26]) text("10:24", size = iw*0.17); translate([-iw*0.42, ih*0.17]) text("TUE 14 MAY", size = iw*0.07);
  translate([iw*0.33, ih*0.315]) { circle(d = iw*0.12); for (a = [0 : 45 : 315]) rotate(a) translate([iw*0.08, -iw*0.012]) square([iw*0.04, iw*0.024]); }
  for (i = [0 : 2]) { translate([-iw*0.42, -ih*(0.3 + i*0.06)]) circle(d = iw*0.03); translate([-iw*0.37, -ih*(0.31 + i*0.06)]) text(["8:30 BUS", "12:00 LUNCH", "17:00 SWIM"][i], size = iw*0.05); } }
for (s = [-1, 1]) piece("frame side", "wood", "#c99a62") translate([s*(w - board)/2, 0, m]) cube([board, d, h], center = true);
for (s = [-1, 1]) piece("frame rail", "wood", "#d8ac74") translate([0, 0, m + s*(h - board)/2]) cube([iw, d, board], center = true);
piece("mirror display", "bought", "#d3e4ec") translate([0, f + 7, m]) difference() { translate([0, 8, 0]) cube([iw, 16, ih], center = true); translate([0, 2.4, 0]) rotate([90, 0, 0]) linear_extrude(5) shown(); }
piece("motion sensor", "bought", "#f3f4f4") translate([0, f, board/2]) { translate([0, 12, 0]) cube([32, 14, 22], center = true); translate([0, 6, 0]) rotate([90, 0, 0]) cylinder(d = 20, h = 6); scale([1, 0.6, 1]) sphere(d = 20); }
piece("back", "plywood", "#c99a62") translate([0, d/2 - 1.5, m]) cube([iw, 3, ih], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-iw*0.2, d/2 - 10, h*0.4]) cube([70, 14, 54], center = true);
piece("speaker", "bought", "#26282c") translate([iw*0.24, d/2 - 3, h*0.4]) rotate([90, 0, 0]) cylinder(d = 40, h = 18);
piece("USB socket", "bought", "#8a8d90") translate([0, d/2 - 5, board + 6]) cube([9, 10, 6], center = true);
