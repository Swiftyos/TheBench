// Coil winder
// also: coil winding machine, wire winder, pickup winder, bobbin winder, transformer winder
// Turn the handle and wire runs off the reel, through the felt that keeps it tight, onto the bobbin. A sensor counts the turns.
place("desk");
length = 380;     // how long the base is
deep = 240;       // how deep the base is
high = 110;       // how high the shaft is
bobbin = 84;      // how wide the bobbin is
long = 70;        // how long the bobbin is
crank = 66;       // how long the handle is
reel = 80;        // how wide the wire reel is
b = 18; zs = b + high; x1 = long/2 + 34; ys = -deep*0.1; blue = "#2f7fc4"; red = "#e8452f"; copper = "#c9702f"; dark = "#26282c"; steel = "#c9ccd0"; pine = "#e2c08d"; yr = deep*0.32; zg = zs + bobbin*0.36;
piece("base", "wood", pine) linear_extrude(b) offset(14) square([length - 28, deep - 28], center = true);
for (s = [-1, 1]) piece("upright", "wood", blue) translate([s*x1, ys, b]) rotate([90, 0, 90]) linear_extrude(18, center = true) difference() { hull() { translate([0, 3]) square([100, 6], center = true); translate([0, high]) circle(d = 44); } translate([0, high]) circle(d = 22); }
for (s = [-1, 1]) piece("bearing", "bought", steel) translate([s*x1, ys, zs]) rotate([0, 90, 0]) linear_extrude(8, center = true) difference() { circle(d = 22); circle(d = 8); }
turns([0, ys, zs], [1, 0, 0]) translate([0, ys, zs]) rotate([0, 90, 0]) {
  piece("shaft", "steel", steel) translate([0, 0, -x1 - 40]) cylinder(d = 8, h = 2*x1 + 72);
  for (s = [-1, 1]) piece("bobbin end", "clear plastic", "#cfeef5") translate([0, 0, s*(long/2 - 2.5)]) linear_extrude(5, center = true) difference() { circle(d = bobbin); circle(d = 8); }
  piece("bobbin core", "wood", "#c08a4e") linear_extrude(long - 10, center = true) difference() { circle(d = 30); circle(d = 8); }
  piece("copper coil", "bought", copper) rotate_extrude() polygon(concat([[15, -long/2 + 5]], [for (i = [0 : 22]) [bobbin*0.33 + (i % 2)*1.6, -long/2 + 5 + i*(long - 10)/22]], [[15, long/2 - 5]]));
  piece("shaft collar", "bought", dark) for (s = [-1, 1]) translate([0, 0, s*(long/2 + 6)]) cylinder(d = 20, h = 12, center = true);
  piece("handle arm", "wood", red) translate([0, 0, x1 + 20]) linear_extrude(9) hull() { circle(d = 30); translate([0, crank]) circle(d = 24); }
  piece("handle", "wood", "#ffc93c") translate([0, crank, x1 + 29]) { cylinder(d = 10, h = 6); translate([0, 0, 5]) cylinder(d = 25, h = 50); }
  piece("counter disc", "plywood", red) translate([0, 0, -x1 - 24]) cylinder(d = 60, h = 6);
  piece("magnet", "bought", steel) translate([0, 22, -x1 - 27]) cylinder(d = 10, h = 3);
}
translate([0, yr, b]) {
  piece("reel pin", "wood", "#c08a4e") cylinder(d = 12, h = 96);
  piece("reel foot", "wood", blue) cylinder(d = 54, h = 18);
  turns([0, 0, 0], [0, 0, 1]) { for (z = [19, 77]) piece("reel side", "bought", dark) translate([0, 0, z]) linear_extrude(4) difference() { circle(d = reel); circle(d = 13); } piece("wire reel", "bought", copper) translate([0, 0, 23]) linear_extrude(54) difference() { circle(d = reel*0.78); circle(d = 13); } }
}
piece("guide post", "wood", blue) translate([-17, yr*0.42 - 9, b]) cube([34, 18, zg - b - 14]);
piece("felt pad", "felt", red) translate([0, yr*0.42, zg]) difference() { cube([34, 18, 28], center = true); cube([40, 40, 1.8], center = true); }
piece("wire", "copper", copper) for (p = [[[reel*0.39, yr, b + 50], [0, yr*0.42 + 9, zg]], [[0, yr*0.42 + 9, zg], [0, yr*0.42 - 9, zg]], [[0, yr*0.42 - 9, zg], [0, ys + 4, zs + bobbin*0.335]]]) hull() for (q = p) translate(q) sphere(d = 1.8, $fn = 8);
piece("sensor post", "wood", pine) translate([-x1 - 58, ys + 13, b]) cube([34, 18, high + 6]);
piece("magnetic sensor", "bought", "#1f7a55") translate([-x1 - 34, ys + 21, zs]) cube([4, 12, 18], center = true);
piece("counter box", "printed plastic", dark) translate([-length*0.32, -deep*0.34, b]) rotate([90, 0, 90]) linear_extrude(96, center = true) polygon([[-24, 0], [24, 0], [24, 52], [8, 52], [-24, 20]]);
translate([-length*0.32, -deep*0.34 - 8, b + 36]) rotate([45, 0, 0]) { piece("display", "bought", "#10161c") translate([0, 0, 2]) cube([80, 28, 4], center = true); piece("turns shown", "paper", "#6fe3ff") translate([0, -6, 4]) linear_extrude(0.5) text("0250", size = 14, halign = "center"); }
piece("button", "bought", red) translate([-length*0.32 + 30, -deep*0.34 + 16, b + 52]) cylinder(d = 14, h = 7);
piece("USB socket", "bought", steel) translate([-length*0.32, -deep*0.34 + 24, b + 10]) cube([9, 8, 4], center = true);
