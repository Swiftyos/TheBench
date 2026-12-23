// Disc sander
// also: disk sander, bench disc sander, sanding disc machine, round sander
// A motor spins a round plate covered in sandpaper. You rest the wood on the table and push it against the disc to square up its end or round a corner.
place("desk");
disc = 260;       // how big the disc is
table = 380;      // how wide the table is
tabled = 170;     // how deep the table is
thick = 18;       // how thick the disc is
board = 18;       // how thick the wood is
teal = "#2f6f7f"; pale = "#e2bd86"; oak = "#a9713b"; dark = "#26292d"; steel = "#c3c8cd"; red = "#cf3a2b"; zc = disc/2 + 62; bw = table + 60; sw = disc + 70; yp = thick + 12;
module block(x, y, z) cube([x, y, z], center = true);
module upright(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
piece("base", "plywood", pale) translate([0, 40, 12 + board/2]) { block(bw, 2*tabled + 150, board); fillet(24, "upright"); fillet(4, "top"); }
for (x = [-1, 1], y = [-1, 1]) piece("rubber foot", "rubber", dark) translate([x*(bw/2 - 36), 40 + y*(tabled + 40), 0]) cylinder(d1 = 34, d2 = 40, h = 12);
piece("motor plate", "plywood", teal) upright(yp + board, board) { translate([0, zc]) circle(d = sw); translate([-sw/2, 12 + board]) square([sw, zc - 12 - board]); }
piece("motor", "bought", dark) translate([0, yp + board, zc]) rotate([-90, 0, 0]) { cylinder(d = 140, h = 170); translate([0, 0, 170]) cylinder(d1 = 140, d2 = 100, h = 16); translate([0, 66, 80]) block(100, 24, 60); }
piece("motor rest", "wood", "#c08a50") translate([0, yp + board + 80, 0]) translate([0, 0, 12 + board]) difference() { translate([-65, -45, 0]) cube([130, 90, zc - 12 - board - 40]); translate([0, 0, zc - 12 - board]) rotate([90, 0, 0]) cylinder(d = 140, h = 200, center = true); translate([-51, -100, zc - 12 - board - 80]) cube([102, 200, 60]); }
turns([0, 0, zc], [0, 1, 0]) { piece("disc", "plywood", oak) upright(thick, thick - 1.5) translate([0, zc]) circle(d = disc);
  piece("sandpaper", "bought", "#8a4b32") upright(1.5, 1.5) translate([0, zc]) circle(d = disc);
  piece("shaft", "steel", steel) upright(yp + board + 2, 34) translate([0, zc]) circle(d = 16); }
piece("disc guard", "plywood", red) upright(yp, yp + 6) difference() { intersection() { translate([0, zc]) circle(d = disc + 50); translate([-disc, 12 + board]) square([2*disc, zc - 12 - board - 6]); } translate([0, zc]) circle(d = disc + 14); }
opens([0, -8, zc], [1, 0, 0], by = 30) piece("table", "plywood", "#e8cfa0") translate([0, -8 - tabled/2, zc - 12]) { block(table, tabled, 24); fillet(12, "front upright"); cut(9, "top") translate([0, -tabled*0.12]) square([table + 9, 19], center = true); }
for (s = [-1, 1]) piece("table support", "plywood", teal) translate([s*(table/2 - 60), 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { polygon([[-tabled + 10, 12 + board], [-10, 12 + board], [-10, zc - 24], [-tabled*0.62, zc - 24]]); translate([-tabled*0.45, zc*0.5]) circle(d = 50); }
slides([1, 0, 0], by = 60) translate([-table*0.17, -8 - tabled*0.62, zc]) { piece("miter bar", "steel", steel) translate([0, 0, -4.5]) block(200, 18.4, 8.6); piece("miter gauge", "hardwood", red) { translate([0, 0, 0]) linear_extrude(16) intersection() { circle(d = 130); translate([-80, -12]) square([160, 99]); } } piece("miter fence", "hardwood", oak) translate([-20, 0, 28]) block(18, 100, 24); piece("gauge knob", "bought", dark) translate([22, 14, 16]) { cylinder(d = 30, h = 18, $fn = 6); } }
piece("dust spout", "printed plastic", dark) translate([disc*0.3, yp + board, 12 + board + 34]) rotate([-90, 0, 0]) difference() { union() { translate([0, 0, 2]) block(74, 64, 4); cylinder(d = 48, h = 60); } translate([0, 0, -1]) cylinder(d = 42, h = 99); }
piece("switch", "bought", dark) translate([bw/2 - 44, -tabled*0.55, 12 + board + 30]) block(50, 60, 60);
piece("stop button", "bought", red) translate([bw/2 - 44, -tabled*0.55 - 30, 12 + board + 30]) rotate([90, 0, 0]) cylinder(d = 32, h = 12);
