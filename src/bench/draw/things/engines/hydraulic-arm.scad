// Hydraulic arm
// also: syringe arm, water powered arm, syringe crane
// Push a syringe at the front and water runs down its tube and pushes out the matching one on the arm. Each colour moves one joint, just like a digger.
place("desk");
base = 360;       // how wide the base is
depth = 380;      // how deep the base is
upper = 240;      // how long the upper arm is
fore = 210;       // how long the front arm is
claw = 90;        // how long the claws are
lean = 62;        // how far up the upper arm points, degrees
dip = 28;         // how far down the front arm points, degrees
b = 12; zt = b + 24; zs = zt + 92; pine = "#e2c08d"; dark = "#8a5a33"; red = "#e8452f"; blue = "#2f7fc4"; green = "#3f9a5a"; gold = "#ffc93c"; ty = depth*0.24; e = [upper*cos(lean), zs + upper*sin(lean)]; w = [e[0] + fore*cos(dip), e[1] - fore*sin(dip)];
module bar(a, c, d1, d2, h) rotate([90, 0, 0]) linear_extrude(h, center = true) difference() { hull() { translate(a) circle(d = d1); translate(c) circle(d = d2); } translate(a) circle(d = 8); translate(c) circle(d = 8); }
module syringe(a, c, col) let (d = c - a, l = norm(d)) translate([a[0], 0, a[1]]) rotate([0, 90 - atan2(d[1], d[0]), 0]) { piece("syringe", "bought", col) { cylinder(d = 17, h = l*0.6); translate([0, 0, l*0.6 - 3]) cylinder(d = 28, h = 3); } piece("plunger", "bought", "#f7f5ef") { translate([0, 0, l*0.6]) cylinder(d = 9, h = l*0.4 - 4); translate([0, 0, l - 6]) cylinder(d = 18, h = 5); } }
module tube(p, col) piece("tube", "bought", col) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = 5, $fn = 10); translate(p[i + 1]) sphere(d = 5, $fn = 10); }
piece("base", "plywood", pine) linear_extrude(b) offset(16) square([base - 32, depth - 32], center = true);
piece("turntable ring", "wood", dark) translate([0, ty, b]) cylinder(d = 130, h = 12);
turns([0, ty, 0], [0, 0, 1]) piece("turntable", "plywood", red) translate([0, ty, b + 12]) cylinder(d = 150, h = 12);
translate([-upper*0.2, ty, 0]) {
  for (s = [-1, 1]) piece("shoulder plate", "plywood", pine) translate([0, s*26, zt]) rotate([90, 0, 0]) linear_extrude(6, center = true) difference() { hull() { translate([20, 2]) square([88, 4], center = true); translate([0, zs - zt]) circle(d = 36); } translate([0, zs - zt]) circle(d = 8); }
  piece("shoulder block", "wood", dark) translate([42, 0, zt + 14]) cube([24, 46, 28], center = true);
  opens([0, 0, zs], [0, 1, 0], by = 18) {
    piece("shoulder pin", "wood", dark) translate([0, 0, zs]) rotate([90, 0, 0]) cylinder(d = 8, h = 70, center = true);
    for (s = [-1, 1]) piece("upper arm", "plywood", gold) translate([0, s*16, 0]) bar([0, zs], e, 34, 28, 6);
    piece("arm spacer", "wood", dark) translate([e[0]*0.42, 0, zs + (e[1] - zs)*0.42]) rotate([90, 0, 0]) cylinder(d = 15, h = 26, center = true);
    g = [0, zs] + (e - [0, zs])*0.22 + 20*[-sin(lean), cos(lean)]; syringe(g, e - (w - e)*0.2, green);
    piece("syringe clip", "printed plastic", red) translate([g[0], 0, g[1]]) rotate([0, 90 - lean, 0]) translate([0, 0, 14]) difference() { cube([24, 26, 22], center = true); cylinder(d = 17, h = 40, center = true); }
    opens([e[0], 0, e[1]], [0, 1, 0], by = 20) {
      piece("elbow pin", "wood", dark) translate([e[0], 0, e[1]]) rotate([90, 0, 0]) cylinder(d = 8, h = 50, center = true);
      for (s = [-1, 1]) piece("front arm", "plywood", gold) translate([0, s*9.5, 0]) bar(e - (w - e)*0.2, w, 22, 24, 6);
      piece("wrist block", "wood", dark) translate([w[0], 0, w[1]]) rotate([0, dip, 0]) translate([-14, 0, 0]) cube([40, 13, 20], center = true);
      translate([w[0], 0, w[1]]) rotate([0, 90 + dip, 0]) for (s = [-1, 1]) piece("claw", "plywood", red) translate([0, 0, 6]) rotate([90, 0, 0]) linear_extrude(6, center = true) polygon([[s*3, 0], [s*22, 14], [s*38, claw*0.5], [s*12, claw], [s*8, claw - 10], [s*24, claw*0.5], [s*12, 24], [s*3, 14]]);
      syringe(e + (w - e)*0.2 + 16.5*[sin(dip), cos(dip)], e + (w - e)*0.86 + 17*[sin(dip), cos(dip)], gold);
    }
  }
  syringe([48, zt + 40], [e[0]*0.42, zs + (e[1] - zs)*0.42] - [0, 6], blue);
}
bank = -depth*0.3; cols = [red, blue, green, gold];
piece("syringe rack", "plywood", pine) translate([0, bank, b]) difference() { translate([-base*0.36, 0, 0]) cube([base*0.72, 12, 70]); for (i = [0 : 3]) translate([(i - 1.5)*base*0.17, 0, 44]) rotate([90, 0, 0]) cylinder(d = 17, h = 60, center = true); }
for (i = [0 : 3]) translate([(i - 1.5)*base*0.17, bank - 40, b + 44]) rotate([-90, 0, 0]) { piece("syringe", "bought", cols[i]) { cylinder(d = 17, h = 80); translate([0, 0, 36]) cylinder(d = 28, h = 4); translate([0, 0, 80]) cylinder(d = 6, h = 10); } slides([0, 0, 1], by = 30) piece("plunger", "bought", "#f7f5ef") { translate([0, 0, -36]) cylinder(d = 9, h = 36); translate([0, 0, -40]) cylinder(d = 22, h = 4); } }
for (i = [0 : 3]) tube([[(i - 1.5)*base*0.17, bank + 50, b + 44], [(i - 1.5)*base*0.12, bank + 90, b + 4], [(i - 1.5)*14 - 30, ty - 90, b + 4], [(i - 1.5)*8 - upper*0.2, ty - 40, zt + 10 + i*6]], cols[i]);
