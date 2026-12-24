// Filament spool winder
// also: filament rewinder, spool winder, respooler, filament winder, spool rewinder
// The motor turns the empty spool and pulls filament off the full one. The guide slides to and fro, so every turn lies next to the last.
place("desk");
length = 560;     // how long the base is
deep = 220;       // how deep the base is
spool = 200;      // how wide the spools are
fat = 62;         // how thick the spools are
full = 160;       // how far the full spool is filled
half = 105;       // how far the other one is filled
air = 16;         // how high the spools are off the base
b = 18; w = 9; zc = b + air + spool/2; xs = length/2 - spool/2 - 14; hot = "#ff6a2a"; blue = "#2f7fc4"; dark = "#26282c"; steel = "#c9ccd0"; white = "#f4f1ea"; ys = fat/2 + 8 + w/2; zg = zc + spool*0.42;
module flange() difference() { circle(d = spool); circle(d = 30); for (a = [0 : 60 : 300]) rotate(a) hull() { translate([spool*0.24, 0]) circle(d = 16); translate([spool*0.38, 0]) circle(d = 34); } }
module spools(f, c) rotate([90, 0, 0]) { for (s = [-1, 1]) piece("spool side", "bought", c) translate([0, 0, s*(fat/2 - 1.5)]) linear_extrude(3, center = true) flange(); piece("spool middle", "bought", c) linear_extrude(fat - 6, center = true) difference() { circle(d = 60); circle(d = 30); } piece("filament", "bought", hot) linear_extrude(fat - 6, center = true) difference() { circle(d = f); circle(d = 60); }
  piece("hub", "printed plastic", blue) linear_extrude(fat + 6, center = true) difference() { circle(d = 30); circle(d = 8); } piece("axle", "steel", steel) cylinder(d = 8, h = 2*ys + 24, center = true); }
piece("base", "wood", "#e2c08d") linear_extrude(b) offset(14) square([length - 28, deep - 28], center = true);
for (x = [-xs, xs]) { turns([x, 0, zc], [0, 1, 0]) translate([x, 0, zc]) spools(x < 0 ? full : half, x < 0 ? dark : white);
  for (s = [-1, 1]) piece("stand", "plywood", blue) translate([x, s*ys, b]) rotate([90, 0, 0]) linear_extrude(w, center = true) difference() { hull() { translate([0, 3]) square([110, 6], center = true); translate([0, zc - b]) circle(d = 34); } hull() { translate([0, 26]) square([50, 8], center = true); translate([0, (zc - b)*0.66]) circle(d = 10); } translate([0, zc - b]) circle(d = 8); }
  for (s = [-1, 1], k = [-1, 1]) piece("stand block", "wood", blue) translate([x + k*34, s*(ys + w/2 + 9), b + 9]) cube([34, 18, 18], center = true); }
piece("gear motor", "bought", "#ffc93c") translate([xs, -ys - w/2 - 26, zc]) { translate([0, 0, -16]) cube([22, 26, 64], center = true); }
piece("coupling", "bought", steel) translate([xs, -ys - w/2 - 1, zc]) rotate([90, 0, 0]) cylinder(d = 16, h = 12);
piece("motor post", "wood", "#c08a4e") translate([xs, -ys - w/2 - 26, b]) translate([-22, -17, 0]) cube([44, 34, zc - 48 - b]);
for (s = [-1, 1]) piece("guide post", "wood", blue) translate([0, s*(fat/2 + 26), b]) translate([-17, -9, 0]) cube([34, 18, zg - b + 18]);
for (k = [-1, 1]) piece("guide rod", "steel", steel) translate([k*8, 0, zg]) rotate([90, 0, 0]) cylinder(d = 6, h = fat + 66, center = true);
slides([0, 1, 0], by = fat*0.3) { piece("guide", "printed plastic", hot) translate([0, 0, zg]) difference() { cube([32, 22, 26], center = true); rotate([0, 90, 0]) translate([0, 0, 0]) cylinder(d = 5, h = 60, center = true); } }
piece("filament strand", "bought", hot) for (p = [[[-xs, 0, zc + full/2 + 1], [-16, 0, zg]], [[-17, 0, zg], [17, 0, zg]], [[16, 0, zg], [xs, 0, zc + half/2 + 1]]]) hull() for (q = p) translate(q) sphere(d = 2.6, $fn = 8);
piece("control box", "printed plastic", dark) translate([-20, -deep/2 + 34, b]) rotate([90, 0, 90]) linear_extrude(130, center = true) polygon([[-28, 0], [28, 0], [28, 54], [8, 54], [-28, 22]]);
translate([-20, -deep/2 + 24, b + 38]) rotate([41.6, 0, 0]) { piece("display", "bought", "#10161c") translate([-18, 0, 2]) cube([80, 30, 4], center = true); piece("length shown", "paper", "#6fe3ff") translate([-18, -6, 4]) linear_extrude(0.5) text("128 m", size = 13, halign = "center"); piece("knob", "bought", hot) translate([44, 0, 0]) cylinder(d = 22, h = 18); }
piece("switch", "bought", "#35c46a") translate([-20 - 65 - 3, -deep/2 + 44, b + 20]) cube([6, 20, 14], center = true);
piece("USB socket", "bought", steel) translate([49, -deep/2 + 50, b + 10]) cube([8, 9, 4], center = true);
