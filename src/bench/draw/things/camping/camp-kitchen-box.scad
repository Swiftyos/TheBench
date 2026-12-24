// Camp kitchen box
// also: chuck box, camping kitchen, camp cooking box, travel kitchen
// The front folds down into a table on chains. Inside there's room for the cooker, pans, cups and food, and it all shuts into one box.
place("outside");
width = 760;      // how wide the box is
deep = 420;       // how deep the box is
height = 480;     // how high the box is
legs = 620;       // how high the legs are
ply = 12;         // how thick the plywood is
shelf = 230;      // how high the shelf is inside
holds(15, "pans and food", "folding front");
W = width/2; D = deep/2; oak = "#d9a566"; g = "#3f7d6b"; f = "#8a5a34"; steel = "#c9ced3"; red = "#c0392b"; zi = legs + ply; yel = "#f2b824";
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 8); }
for (s = [-1, 1]) { for (y = [-1, 1]) piece("leg", "wood", f) translate([s*(W - 23.5), y*(D - 23.5), legs/2]) cube([47, 47, legs], center = true);
  piece("leg rail", "wood", f) translate([s*(W - 23.5), 0, 140]) cube([22, deep - 94, 75], center = true); piece("side", "plywood", g) translate([s*(W - ply/2), 0, legs + height/2]) cube([ply, deep, height], center = true);
  piece("carry handle", "bought", "#2b2d30") translate([s*W, 0, legs + height*0.72]) { for (y = [-50, 50]) translate([s*10, y, 0]) cube([20, 14, 14], center = true); translate([s*22, 0, 0]) cube([8, 116, 14], center = true); } }
piece("long rail", "wood", f) translate([0, 0, 140]) cube([width - 69, 22, 75], center = true);
for (z = [legs + ply/2, legs + height - ply/2]) piece(z > legs + 99 ? "top" : "bottom", "plywood", g) translate([0, 0, z]) cube([width - 2*ply, deep, ply], center = true);
piece("back", "plywood", oak) translate([0, D - ply/2, legs + height/2]) cube([width - 2*ply, ply, height - 2*ply], center = true);
piece("shelf", "plywood", oak) translate([0, ply/2 - 6, zi + shelf]) cube([width - 2*ply, deep - ply - 12, ply], center = true); piece("divider", "plywood", oak) translate([W*0.1, ply/2 - 6, zi + (shelf - ply/2)/2]) cube([ply, deep - ply - 12, shelf - ply/2], center = true);
opens([0, -D, legs + ply/2], [1, 0, 0], by = -90) { piece("folding front", "plywood", oak) translate([0, -D - 1 - (height - 14)/2, legs + ply/2]) cube([width, height - 14, ply], center = true); for (x = [-0.6, 0.6]) piece("hinge", "bought", steel) translate([x*W, -D - 1, legs + ply + 1]) cube([60, 40, 2], center = true); }
for (s = [-1, 1]) { piece("chain", "bought", steel) line([s*(W - ply - 12), -D + 14, legs + height*0.8], [s*(W - ply - 12), -D - height + 60, legs + ply], 6); piece("chain eye", "bought", steel) translate([s*(W - ply - 9), -D + 14, legs + height*0.8]) cube([18, 14, 14], center = true); }
piece("two-ring cooker", "bought", "#2f6fb5") translate([-W*0.42, -10, zi]) { translate([0, 0, 40]) cube([300, 240, 80], center = true); for (x = [-75, 75]) translate([x, 0, 80]) { cylinder(d = 90, h = 8); for (a = [0, 90]) rotate(a) translate([0, 0, 13]) cube([130, 6, 10], center = true); } for (x = [-75, 75]) translate([x, -120, 40]) rotate([90, 0, 0]) cylinder(d = 30, h = 14); }
piece("pan", "bought", "#55595e") translate([-W*0.42 - 75, -10, zi + 98]) { difference() { cylinder(d = 170, h = 70, $fn = 28); translate([0, 0, 4]) cylinder(d = 164, h = 80, $fn = 28); } translate([0, -120, 56]) rotate([-6, 0, 0]) cube([24, 120, 10], center = true); }
for (i = [0 : 2]) piece("mug", "bought", [red, yel, "#2f8fa0"][i]) translate([-W*0.72 + i*105, -40, zi + shelf + ply/2]) { difference() { cylinder(d = 82, h = 90, $fn = 20); translate([0, 0, 4]) cylinder(d = 76, h = 99, $fn = 20); } translate([0, -48, 45]) rotate([90, 0, 90]) difference() { cylinder(d = 56, h = 10, center = true); cylinder(d = 38, h = 20, center = true); translate([40, 0, 0]) cube([56, 90, 30], center = true); } }
for (i = [0 : 2]) piece("food tin", "bought", ["#d9d3c4", red, "#d9d3c4"][i]) translate([W*0.3 + i*88 - 20, 40, zi + shelf + ply/2]) cylinder(d = 76, h = 110, $fn = 20);
piece("water bottle", "bought", "#2f8fc4") translate([W*0.35, 0, zi]) { cylinder(d = 90, h = 150, $fn = 20); translate([0, 0, 150]) cylinder(d1 = 90, d2 = 40, h = 30, $fn = 20); translate([0, 0, 178]) cylinder(d = 40, h = 24, $fn = 16); }
piece("bread box", "bought", yel) translate([W*0.72, 0, zi + 55]) cube([130, 240, 110], center = true);
