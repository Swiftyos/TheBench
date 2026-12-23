// Pen plotter
// also: drawing machine, XY plotter, plotter, pen drawing machine, writing machine
// It holds a real pen and draws on paper. Two motors pull the bar and the pen holder about on belts, and a little servo lifts the pen between lines.
place("desk");
width = 520;      // how wide it is
depth = 400;      // how deep it is
paper = 210;      // how deep the paper is
rod = 8;          // how thick the rods are
pen = 140;        // how long the pen is
board = 12;       // how thick the base is
petals = 9;       // how many petals the drawing has
zr = board + 46; X = width/2 - 30; ph = paper*0.4; gx = ph - 40; py = 26; red = "#e0452f"; dark = "#26282c"; yr = depth/2 - 30;
piece("base", "plywood", "#e8cfa0") linear_extrude(board) offset(14) square([width - 28, depth - 28], center = true);
piece("paper", "paper", "#fbfaf5") translate([0, -4, board]) linear_extrude(0.6) square([paper*1.414, paper], center = true);
piece("drawing", "paper", "#2f6fb5") translate([gx + 22 - ph, py - 30, board + 0.6]) linear_extrude(0.5) { for (k = [0 : petals - 1]) rotate(k*360/petals) translate([ph*0.55, 0]) difference() { scale([1, 0.52]) circle(r = ph*0.45); scale([1, 0.48]) circle(r = ph*0.45 - 2); } difference() { circle(r = ph*0.24); circle(r = ph*0.24 - 2); } }
for (x = [-1, 1], y = [-1, 1]) piece("corner block", "printed plastic", red) translate([x*X, y*yr, board + 28]) cube([42, 34, 56], center = true);
for (y = [-1, 1]) piece("long rod", "steel", "#c9ccd0") translate([0, y*yr, zr]) rotate([0, 90, 0]) cylinder(d = rod, h = 2*X + 30, center = true);
for (x = [-1, 1]) piece("stepper motor", "bought", dark) translate([x*X, yr, board + 76]) cube([42, 42, 40], center = true);
slides([1, 0, 0], by = 110) translate([gx, 0, zr]) {
  for (y = [-1, 1]) piece("slider", "printed plastic", dark) translate([0, y*yr, 6]) difference() { cube([66, 30, 38], center = true); translate([0, 0, -6]) rotate([0, 90, 0]) cylinder(d = rod + 0.8, h = 99, center = true); }
  for (x = [-1, 1]) piece("cross rod", "steel", "#c9ccd0") translate([x*22, 0, 14]) rotate([90, 0, 0]) cylinder(d = rod, h = 2*yr + 10, center = true);
  slides([0, 1, 0], by = 80) translate([0, py, 14]) {
    piece("pen carriage", "printed plastic", red) difference() { cube([72, 48, 24], center = true); for (x = [-1, 1]) translate([x*22, 0, 0]) rotate([90, 0, 0]) cylinder(d = rod + 0.8, h = 99, center = true); }
    piece("servo", "bought", "#2f6fb5") translate([-16, -4, 24]) cube([23, 12, 24], center = true);
    slides([0, 0, 1], by = 10) translate([22, -30, 0]) {
      piece("pen holder", "printed plastic", dark) translate([0, 0, -8]) difference() { union() { cylinder(d = 24, h = 34); translate([-12, -4, 0]) cube([24, 10, 34]); } translate([0, 0, -1]) cylinder(d = 11, h = 40); }
      piece("pen", "bought", "#2f6fb5") translate([0, 0, board + 1.1 - zr - 14]) { cylinder(d1 = 2, d2 = 11, h = 20); translate([0, 0, 20]) cylinder(d = 11, h = pen - 20); translate([0, 0, pen]) cylinder(d1 = 11, d2 = 8, h = 4); }
    }
  }
}
for (y = [-1, 1]) piece("belt", "rubber", dark) translate([0, y*yr, board + 52]) cube([2*X - 42, 6, 2], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, depth/2 - 40, board + 7]) cube([70, 54, 14], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([0, depth/2 - 9, board + 2]) cube([9, 8, 4], center = true);
