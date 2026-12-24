// Folding table
// also: fold away table, card table, picnic table, craft fair table, trestle table
// A table on two pairs of crossed legs. Lift the top off its catch, close the legs like scissors, and it goes flat behind a door.
place("floor");
width = 1000;     // how wide it is
depth = 620;      // how deep it is
height = 730;     // how high the top is
leg = 44;         // how wide the legs are
bar = 25;         // how thick the round bars are
boards = 5;       // how many boards there are in the top
holds(35, "dinner for two", "top board");
top = 20; t = 20; under = height - top; d = depth/2 - 70; x1 = width/2 - 70; x2 = x1 - t - 1; zt = under - leg/2 - 6; a = atan((zt - leg/2)/(2*d)); mid = (zt + leg/2)/2;
module stick(p, q) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate(p) circle(d = leg); translate(q) circle(d = leg); }
module round_bar(x) rotate([0, 90, 0]) cylinder(d = bar, h = 2*x, center = true);
for (i = [0 : boards - 1]) piece("top board", "wood", "#e2b877") translate([0, (i - (boards - 1)/2)*depth/boards, under + top/2]) cube([width, depth/boards - 5, top], center = true);
for (s = [-1, 1]) piece("batten", "wood", "#c08a4d") translate([s*(x2 - t - 2), 0, under - 24]) rotate([90, 0, 90]) linear_extrude(20, center = true) hull() { translate([0, 14]) square([depth - 60, 20], center = true); square([2*d + 44, 48], center = true); }
for (s = [-1, 1]) piece("outer leg", "wood", "#3f7f8c") translate([s*x1, 0, 0]) stick([-d, leg/2], [d, zt]);
piece("upper bar", "wood", "#e2b877") translate([0, d, zt]) round_bar(x1 + t/2);
piece("lower bar", "wood", "#e2b877") translate([0, -d + 110/tan(a), leg/2 + 110]) round_bar(x1);
opens([0, 0, mid], [1, 0, 0], by = -2*a + 8) {
  for (s = [-1, 1]) piece("inner leg", "wood", "#3f7f8c") translate([s*x2, 0, 0]) stick([d, leg/2], [-d, zt]);
  piece("upper bar", "wood", "#e2b877") translate([0, -d, zt]) round_bar(x2 + t/2);
  piece("lower bar", "wood", "#e2b877") translate([0, d - 110/tan(a), leg/2 + 110]) round_bar(x2);
}
for (s = [-1, 1]) piece("pivot bolt", "bought", "#8a8d90") translate([s*(x1 + x2)/2, 0, mid]) rotate([0, 90, 0]) cylinder(d = 10, h = 2*t + 12, center = true);
