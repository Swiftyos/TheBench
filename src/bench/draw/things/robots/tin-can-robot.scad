// Tin can robot
// also: can robot, junk robot, recycled robot, scrap robot, robot from old cans
// A robot made of things from the recycling: two clean cans, bottle tops, springs and jar lids. A small light in its chest comes on with the switch at the back.
place("desk");
can = 86;         // how wide the big can is
body = 118;       // how high the big can is
head = 68;        // how wide the head is
face = 62;        // how high the head is
leg = 62;         // how long the legs are
arm = 96;         // how long the arms are
tin = "#c9ccd0"; red = "#e8452f"; blue = "#2f7fc4"; gold = "#ffc93c"; dark = "#26282c"; zb = 14 + leg; zn = zb + body; zh = zn + 12;
module tin_(d, h) { rotate_extrude() polygon(concat([[0, 0], [d/2 + 1.5, 0], [d/2 + 1.5, 3], [d/2, 4]], [for (i = [0 : 12]) [d/2 - (i % 2)*1.2, h*0.3 + i*h*0.034]], [[d/2, h - 4], [d/2 + 1.5, h - 3], [d/2 + 1.5, h], [0, h]])); }
piece("big can", "bought", tin) translate([0, 0, zb]) difference() { tin_(can, body); translate([0, 0, -1]) cylinder(d = can - 5, h = body - 3); }
piece("wood disc", "plywood", "#e2c08d") translate([0, 0, zb + 1]) cylinder(d = can - 5, h = 9);
piece("label", "paper", blue) translate([0, 0, zb + body*0.32]) linear_extrude(body*0.36) difference() { circle(d = can + 1.6); circle(d = can + 0.2); }
for (s = [-1, 1]) {
  piece("leg", "wood", red) translate([s*can*0.24, 0, 8]) cylinder(d = 15, h = leg + 16);
  piece("jar lid", "bought", gold) translate([s*can*0.42, 4, 0]) { cylinder(d = can*0.78, h = 8); cylinder(d = can*0.81, h = 3); }
  opens([s*can/2, 0, zb + body*0.84], [1, 0, 0], by = 60) translate([s*(can/2 + 3), 0, zb + body*0.84]) {
    piece("bottle top", "bought", red) rotate([0, 90, 0]) cylinder(d = 30, h = 7, center = true);
    translate([s*12, 0, 0]) rotate([s*18, s*-10, 0]) {
      piece("arm bolt", "bought", tin) rotate([0, 90, 0]) cylinder(d = 8, h = 24, center = true);
      piece("spring arm", "bought", "#8d9298") translate([0, 0, 2 - arm]) linear_extrude(arm, twist = -360*9) translate([7, 0]) circle(d = 3.4, $fn = 8);
      piece("clothes peg", "bought", "#e2c08d") translate([0, 0, -arm - 24]) for (k = [-1, 1]) hull() { translate([-5, k*5 - 4, 0]) cube([10, 8, 30]); translate([-5, k*9 - 2, -16]) cube([10, 4, 4]); }
    } }
}
turns([0, 0, zn], [0, 0, 1]) {
  piece("neck", "bought", gold) translate([0, 0, zn]) { cylinder(d = 34, h = 12); translate([0, 0, 4]) cylinder(d = 40, h = 4); }
  piece("small can", "bought", tin) translate([0, 0, zh]) difference() { tin_(head, face); translate([0, 0, 3]) cylinder(d = head - 5, h = face - 6); }
  for (s = [-1, 1]) { piece("bottle top", "bought", [red, blue][(s + 1)/2]) translate([s*head*0.21, -head*0.44, zh + face*0.62]) rotate([90, 0, 0]) cylinder(d = 28, h = 8); piece("nut", "bought", "#f7f5ef") translate([s*head*0.21, -head*0.44 - 8, zh + face*0.62]) rotate([90, 0, 0]) cylinder(d = 17, h = 3); piece("pupil", "bought", dark) translate([s*head*0.21 + 2, -head*0.44 - 11, zh + face*0.6]) rotate([90, 0, 0]) cylinder(d = 8, h = 2);
    piece("ear bolt", "bought", "#8d9298") translate([s*head/2, 0, zh + face*0.55]) rotate([0, s*90, 0]) { cylinder(d = 20, h = 6, $fn = 6); cylinder(d = 8, h = 16); } }
  piece("zip mouth", "bought", dark) translate([0, 0, zh + face*0.2]) intersection() { difference() { cylinder(d = head + 4, h = 10); translate([0, 0, -1]) cylinder(d = head - 1, h = 12); for (a = [-32 : 8 : 32]) rotate(a) translate([0, -head/2 - 1, 5]) cube([2, 6, 4], center = true); } translate([0, -head/2, 0]) cube([head*0.66, head*0.6, 40], center = true); }
  piece("antenna", "bought", "#8d9298") translate([0, 0, zh + face - 2]) { cylinder(d = 4, h = 40); cylinder(d = 16, h = 6); }
  piece("bead", "bought", red) translate([0, 0, zh + face + 42]) sphere(d = 18);
}
piece("LED light", "bought", "#ffe36a") translate([0, -can/2 + 4, zb + body*0.5]) rotate([90, 0, 0]) cylinder(d = 24, h = 8);
piece("dial", "bought", red) for (s = [-1, 1]) translate([s*22, -can*0.42, zb + body*0.5]) rotate([90, 0, s*30]) cylinder(d = 11, h = 6);
piece("battery box", "bought", dark) translate([0, 0, zb + 41]) cube([58, 31, 62], center = true);
piece("switch", "bought", red) translate([0, can/2, zb + body*0.5]) cube([14, 10, 20], center = true);
