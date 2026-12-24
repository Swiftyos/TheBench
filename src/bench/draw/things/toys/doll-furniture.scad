// Doll furniture
// also: dolls' house furniture, dollhouse furniture, miniature furniture, doll bed, doll table and chairs
// A little bedroom for dolls: a bed with a quilt, a wardrobe with doors that open, and a round table with chairs, all on a felt rug.
place("floor");
rug = 480;        // how wide the rug is
table = 120;      // how wide the table is
high = 78;        // how high the table is
chairs = 2;       // how many chairs there are
bed = 200;        // how long the bed is
wardrobe = 220;   // how high the wardrobe is
board = 6;        // how thick the wood is
b = board; dr = rug*0.72; plain = "#e8c793"; white = "#fdf8ee"; teal = "#2f8f9d"; red = "#e4572e"; yellow = "#ffcf3f"; z = 3;
module flatly(w, d, r) linear_extrude(3) { square([w, d], center = true); fillet(r); }
piece("rug", "felt", "#bfe3d6") flatly(rug - 40, dr - 40, 30);
piece("rug border", "felt", teal) difference() { flatly(rug, dr, 46); translate([0, 0, -1]) linear_extrude(9) { square([rug - 40, dr - 40], center = true); fillet(30); } }
/* The table, and the chairs round it. */
translate([-rug*0.23, -dr*0.2, z]) {
  piece("table top", "plywood", plain) translate([0, 0, high - b]) { cylinder(d = table, h = b); fillet(2, "top"); }
  piece("table leg", "wood", white) { cylinder(d = 18, h = high - b); cylinder(d1 = table*0.5, d2 = 18, h = 12); }
  piece("vase", "wood", teal) translate([0, 0, high]) { cylinder(d1 = 14, d2 = 20, h = 14); cylinder(d = 11, h = 20); }
  piece("flower", "felt", "#ef6fa0") translate([0, 0, high + 20]) for (i = [0 : 4]) rotate(i*72) translate([8, 0, 0]) cylinder(d = 11, h = 3);
  for (i = [0 : chairs - 1]) rotate(205 + i*(chairs > 2 ? 360/chairs : 130)) translate([table*0.5 + 14, 0, 0]) {
    piece("seat", "plywood", red) translate([0, 0, high*0.52]) linear_extrude(b) { square(48, center = true); fillet(8); }
    for (u = [-1, 1], v = [-1, 1]) piece("chair leg", "wood", white) translate([u*17, v*17, 0]) cylinder(d = 8, h = high*0.52);
    piece("chair back", "plywood", red) translate([24 - b, 0, high*0.52 + b]) rotate([90, 0, 90]) linear_extrude(b) { translate([0, high*0.32]) square([44, high*0.64], center = true); fillet(10); hole(15, [0, high*0.4]); }
  }
}
/* The bed stands along the right, with its head at the back. */
translate([rug*0.25, dr*0.06, z]) {
  w = bed*0.5; for (s = [-1, 1]) piece(s > 0 ? "head end" : "foot end", "plywood", teal) translate([0, s*(bed/2 - b/2) + b/2, 0]) rotate([90, 0, 0]) linear_extrude(b) { translate([-w/2, 0]) square([w, s > 0 ? bed*0.44 : bed*0.27]); fillet(14); cut() translate([-w/2 + 14, -1]) square([w - 28, 16]); }
  piece("bed base", "plywood", teal) translate([0, 0, 28]) cube([w, bed - 2*b, b], center = true);
  piece("mattress", "foam", white) translate([0, 0, 28 + b/2 + 9]) { cube([w - 4, bed - 2*b, 18], center = true); fillet(4); }
  piece("quilt", "cotton", yellow) difference() { translate([0, -bed*0.13, 28 + b/2 + 10]) { cube([w + 2, bed*0.68 - 2*b, 22], center = true); fillet(5, "top"); } translate([0, 0, 28 + b/2 - 1]) cube([w - 4, bed, 38], center = true); }
  for (i = [-1 : 1]) piece("quilt stripe", "cotton", red) translate([0, -bed*0.13 + i*bed*0.17, 28 + b/2 + 22]) cube([w - 12, 11, 2], center = true);
  piece("pillow", "cotton", white) translate([0, bed*0.35, 28 + b/2 + 25]) scale([w*0.4, bed*0.09, 9]) sphere(r = 1);
}
/* The wardrobe stands at the back. */
ww = wardrobe*0.62; wd = 70; translate([-rug*0.23, dr/2 - wd/2 - 14, z]) {
  piece("wardrobe box", "plywood", white) { translate([0, 0, wardrobe/2]) cube([ww, wd, wardrobe], center = true); cut() translate([0, -b, wardrobe/2]) cube([ww - 2*b, wd, wardrobe - 2*b], center = true); }
  piece("wardrobe top", "plywood", teal) translate([0, -2, wardrobe]) linear_extrude(b) { square([ww + 16, wd + 16], center = true); fillet(5); }
  for (s = [-1, 1]) opens([s*ww/2, -wd/2, 0], [0, 0, -s], by = 100) {
    piece("door", "plywood", "#f9c6cf") translate([s*ww/4, -wd/2 - b/2, wardrobe/2]) { cube([ww/2 - 1, b, wardrobe - 4], center = true); cut(2, "front") translate([s*ww/4, wardrobe*0.5]) { square([ww*0.3, wardrobe*0.72], center = true); fillet(6); } }
    piece("knob", "wood", yellow) translate([s*7, -wd/2 - b - 4, wardrobe*0.5]) sphere(d = 11);
  }
}
