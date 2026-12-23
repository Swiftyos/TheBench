// Camera obscura
// also: pinhole viewer, drawing box, tracing box, dark box
// The lens throws a picture of the view onto a slanted mirror, which sends it up to the glass on top. Lay thin paper on it and trace what you see.
place("desk");
width = 240;      // how wide the box is
deep = 380;       // how deep the box is
high = 220;       // how high the box is
ply = 9;          // how thick the wood is
lens = 64;        // how wide the lens tube is
out = 60;         // how far the lens slides out
in = width - 2*ply; hm = high - 2*ply - 8; yb = deep/2 - ply; ys = yb - hm; walnut = "#7a4a2b"; brass = "#d9a53a"; zg = high - ply;
for (s = [-1, 1]) piece("side", "plywood", walnut) translate([s*(width - ply)/2, 0, zg/2]) cube([ply, deep, zg], center = true);
piece("bottom", "plywood", walnut) translate([0, 0, ply/2]) cube([in, deep - 2*ply, ply], center = true);
piece("back", "plywood", walnut) translate([0, deep/2 - ply/2, zg/2]) cube([in, ply, zg], center = true);
piece("front", "plywood", walnut) translate([0, -deep/2 + ply/2, zg/2]) rotate([90, 0, 0]) linear_extrude(ply, center = true) difference() { square([in, zg], center = true); circle(d = lens + 1); }
piece("top board", "plywood", walnut) translate([0, (ys - deep/2)/2, high - ply/2]) cube([width, ys + deep/2, ply], center = true);
piece("mirror", "mirror", "#cfe3ea") translate([0, yb - hm/2, ply + hm/2]) rotate([45, 0, 0]) cube([in, hm*1.414 - 3, 3], center = true);
piece("frosted window", "clear plastic", "#e8f4f2") translate([0, yb - hm/2, zg - 1.5]) cube([in, hm, 3], center = true);
translate([0, yb - hm/2, zg]) scale(hm/200) {
  piece("tracing paper", "paper", "#fffdf4") translate([-85, -80, 0]) cube([170, 150, 1]);
  piece("traced picture", "paper", "#7cc05a") translate([0, 0, 1]) linear_extrude(0.6) { translate([-80, -75]) square([160, 42]); translate([46, 8]) circle(d = 52); translate([28, 0]) circle(d = 34); translate([62, -4]) circle(d = 32); }
  piece("traced picture", "paper", "#8a5a34") translate([42, -33, 1]) linear_extrude(0.8) square([8, 30]);
  piece("traced picture", "paper", "#f2c230") translate([-60, -33, 1]) linear_extrude(0.7) square([56, 40]);
  piece("traced picture", "paper", "#d5382c") translate([-32, 7, 1]) linear_extrude(0.7) polygon([[-36, 0], [36, 0], [0, 30]]);
  piece("traced picture", "paper", "#2f7fc4") translate([-40, -33, 1.7]) linear_extrude(0.6) square([14, 24]);
}
opens([0, deep/2, zg], [1, 0, 0], by = 100) piece("lid", "plywood", walnut) translate([0, deep/2 - ply/2, zg]) rotate([-12, 0, 0]) translate([0, 0, hm/2 + 1]) cube([width, ply, hm], center = true);
for (s = [-1, 1]) piece("hinge", "bought", brass) translate([s*width*0.3, deep/2 + 3, zg]) rotate([0, 90, 0]) cylinder(d = 7, h = 40, center = true);
slides([0, -1, 0], by = 40) translate([0, -deep/2, zg/2]) rotate([90, 0, 0]) {
  piece("lens tube", "bought", brass) translate([0, 0, -60]) difference() { union() { cylinder(d = lens, h = 60 + out); translate([0, 0, 50 + out]) cylinder(d = lens + 10, h = 12); } translate([0, 0, -1]) cylinder(d = lens - 5, h = 99 + out); }
  piece("lens", "bought", "#8fcbe8") translate([0, 0, out - 14]) cylinder(d = lens - 5, h = 8);
}
