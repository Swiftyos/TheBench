// Potting bench
// also: garden work bench, planting table, gardening bench, plant bench
// A bench at standing height for filling pots and sowing seeds. Pots go on the shelf, bags of soil below, and tools hang on the back.
place("outside");
width = 1200;     // how wide it is
deep = 560;       // how deep it is
top = 900;        // how high the table is
back = 1500;      // how high the back is
low = 220;        // how high the shelf underneath is
slats = 5;        // how many boards the table has
holds(50, "pots and soil", "table board");
W = width/2; D = deep/2; leg = 47; oak = "#c79a63"; f = "#8a5a34"; g = "#5c8a72"; lx = W - 60; clay = "#c8693f"; pitch = deep/slats;
module pot(d, h) difference() { union() { cylinder(d1 = d*0.7, d2 = d*0.94, h = h, $fn = 20); translate([0, 0, h*0.76]) cylinder(d = d, h = h*0.24, $fn = 20); } translate([0, 0, 8]) cylinder(d1 = d*0.6, d2 = d*0.84, h = h, $fn = 20); }
for (s = [-1, 1]) { piece("front leg", "wood", f) translate([s*lx, -D + 37.5, (top - 22)/2]) cube([leg, 75, top - 22], center = true); piece("back leg", "wood", f) translate([s*lx, D - 37.5, back/2]) cube([leg, 75, back], center = true);
  piece("side rail", "wood", f) translate([s*(lx - leg/2 - 11), 0, top - 72]) cube([22, deep - 4, 100], center = true); piece("low side rail", "wood", f) translate([s*(lx - leg/2 - 23.5), 0, low - 47 - 37.5]) cube([47, deep - 4, 75], center = true);
  piece(s < 0 ? "front rail" : "back rail", "wood", f) translate([0, s*(D - 13), top - 72]) cube([2*lx - leg - 44, 22, 100], center = true); }
piece("middle bearer", "wood", f) translate([0, 0, top - 22 - 37.5]) cube([47, deep - 48, 75], center = true);
for (i = [0 : slats - 1]) { y = -D - 20 + (deep - 55)/slats*(i + 0.5); w = (deep - 55)/slats - 6; piece("table board", "wood", oak) translate([0, y, top - 11]) cube([width, w, 22], center = true); }
for (i = [-1 : 1]) piece("shelf board", "wood", oak) translate([0, i*(deep - 156)/3, low - 23.5]) cube([2*lx - leg - 2, (deep - 156)/3 - 8, 47], center = true);
for (i = [0 : 2]) piece("back board", "wood", g) translate([0, D - 86, top + 60 + i*160]) cube([width, 22, 150], center = true);
piece("top shelf", "wood", oak) translate([0, D - 104, back + 11]) cube([width + 40, 200, 22], center = true);
for (x = [-0.32, 0, 0.32]) translate([x*width, D - 97, top + 230]) { piece("hook", "bought", "#c9a227") rotate([90, 0, 0]) { cylinder(d = 24, h = 4); cylinder(d = 7, h = 34); translate([0, 6, 28]) cube([7, 16, 6], center = true); } }
translate([-0.32*width, D - 97 - 20, top + 230]) { piece("trowel", "bought", "#c0392b") { translate([0, 0, -8]) rotate([90, 0, 0]) difference() { cylinder(d = 30, h = 10, center = true); cylinder(d = 16, h = 20, center = true); } translate([0, 0, -80]) cylinder(d = 26, h = 120, center = true); translate([0, 0, -150]) cylinder(d = 9, h = 60, center = true); } piece("trowel blade", "bought", "#c9ced3") translate([0, 0, -178]) rotate([90, 0, 0]) linear_extrude(3, center = true) hull() { square([70, 1], center = true); translate([0, -70]) square([64, 1], center = true); translate([0, -120]) circle(d = 8); } }
translate([0, D - 97 - 20, top + 230]) piece("hand fork", "bought", "#c0392b") { translate([0, 0, -8]) rotate([90, 0, 0]) difference() { cylinder(d = 30, h = 10, center = true); cylinder(d = 16, h = 20, center = true); } translate([0, 0, -80]) cylinder(d = 26, h = 120, center = true); translate([0, 0, -150]) cylinder(d = 9, h = 60, center = true); translate([0, 0, -180]) cube([70, 5, 12], center = true); for (x = [-29, 0, 29]) translate([x, 0, -230]) cube([9, 5, 100], center = true); }
for (q = [[-0.36, 150, 130], [-0.2, 110, 100], [0.1, 130, 115], [0.32, 170, 150]]) translate([q[0]*width, D - 118, back + 22]) piece("clay pot", "clay", clay) pot(q[1], q[2]);
translate([0.3*width, -30, top]) { piece("clay pot", "clay", clay) pot(190, 170); piece("soil", "soil", "#4a3526") translate([0, 0, 9]) cylinder(d1 = 115, d2 = 150, h = 130, $fn = 20); piece("tomato plant", "bought", "#4f9a3f") translate([0, 0, 120]) { cylinder(d = 9, h = 230, $fn = 6); for (i = [0 : 8]) rotate(i*137) translate([0, 0, 50 + i*22]) rotate([0, 62, 0]) translate([0, 0, 58]) scale([0.12, 0.62, 1]) sphere(d = 110, $fn = 8); } }
translate([-0.22*width, 0, low]) piece("bag of soil", "bought", "#e0a526") hull() { translate([0, 0, 8]) cube([430, 300, 16], center = true); translate([0, 0, 80]) cube([370, 230, 90], center = true); translate([0, 0, 130]) cube([300, 160, 20], center = true); }
translate([0.24*width, 0, low]) piece("bucket", "bought", "#2f7d8a") difference() { cylinder(d1 = 200, d2 = 270, h = 250, $fn = 28); translate([0, 0, 4]) cylinder(d1 = 194, d2 = 265, h = 250, $fn = 28); }
