// Kaleidoscope
// also: mirror tube toy, pattern tube, bead kaleidoscope
// Three long mirrors in a tube turn a few coloured beads into a flower. Look in at the back and turn the ring at the front, and the pattern changes.
place("desk");
long = 230;       // how long the tube is
wide = 70;        // how wide the tube is
stand = 100;      // how high the stand is
base = 130;       // how wide the stand is
points = 6;       // how many points the pattern has
tilt = 20;        // how far it tips up, degrees
in = wide - 6; step = 360/points; red = "#e8452f"; gold = "#ffc93c"; teal = "#1fa89a"; purple = "#6b3fa0"; pink = "#ff6fa8"; blue = "#2f7fc4"; wood = "#c08a50";
module along(y) translate([0, y, 0]) rotate([90, 0, 0]) children();
piece("board", "wood", wood) { translate([-base/2, -85, 0]) cube([base, 170, 18]); fillet(16, "upright"); }
for (y = [-56, 56]) piece("rest", "plywood", wood) translate([0, y, 18]) rotate([90, 0, 0]) linear_extrude(12, center = true) let (zc = stand - 18 - y*tan(tilt)) difference() { hull() { translate([0, 1]) square([base*0.72, 2], center = true); translate([0, zc - 4]) square([wide*0.94, 8], center = true); } translate([0, zc]) scale([1, 1/cos(tilt)]) circle(d = wide); }
translate([0, 0, stand]) rotate([-tilt, 0, 0]) {
  piece("tube", "cardboard", purple) along(long/2) linear_extrude(long) difference() { circle(d = wide); circle(d = in); }
  for (i = [0 : 2]) piece("mirror", "mirror", "#dfe8ec") along(long/2 - 12) rotate(i*120) translate([0, -in/4 + 1.6, (long - 14)/2]) cube([in*0.8, 3, long - 14], center = true);
  piece("eye cap", "printed plastic", gold) along(long/2 + 4) difference() { cylinder(d = wide + 8, h = 18); translate([0, 0, 4]) cylinder(d = wide, h = 20); translate([0, 0, -1]) cylinder(d = 16, h = 9); }
  for (i = [0 : 2]) piece("paper band", "paper", [teal, gold, pink][i]) along(18 - i*18 + 8) linear_extrude(14) difference() { circle(d = wide + 1); circle(d = wide); }
  turns([0, -long/2, 0], [0, 1, 0]) along(-long/2) {
    piece("turning ring", "printed plastic", gold) difference() { translate([0, 0, -14]) cylinder(d = wide + 10, h = 34); translate([0, 0, -15]) cylinder(d = wide + 1, h = 16.4); cylinder(d = in, h = 30); }
    for (z = [2, 15]) piece("clear window", "clear plastic", "#f4fbff") translate([0, 0, z]) cylinder(d = in, h = 3);
    translate([0, 0, 5]) {
      piece("bead", "bought", gold) cylinder(d = in*0.2, h = 10);
      for (i = [0 : points - 1]) rotate(i*step) {
        piece("bead", "bought", red) translate([in*0.2, 0, 0]) cylinder(d = in*0.19, h = 10, $fn = 4);
        piece("bead", "bought", teal) rotate(step/2) translate([in*0.25, 0, 0]) cylinder(d = in*0.12, h = 10);
        piece("bead", "bought", blue) translate([in*0.37, 0, 0]) cylinder(d = in*0.15, h = 10, $fn = 6);
        piece("bead", "bought", pink) rotate(step/2) translate([in*0.4, 0, 0]) cylinder(d = in*0.16, h = 10, $fn = 3);
      }
    }
  }
}
