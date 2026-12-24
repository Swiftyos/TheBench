// Belt sander
// also: bench belt sander, sanding machine, linisher, stationary belt sander
// A loop of sandpaper runs round two rollers. You hold wood against the stop at the end, and the belt makes it smooth and flat.
place("desk");
apart = 420;      // how far apart the rollers are
wide = 100;       // how wide the belt is
drum = 80;        // how thick the rollers are
high = 190;       // how high the belt is
board = 18;       // how thick the wood is
teal = "#2f6f7f"; pale = "#e2bd86"; oak = "#a9713b"; dark = "#26292d"; steel = "#c3c8cd"; red = "#cf3a2b"; grit = "#8a4b32"; zc = high - drum/2 - 2; xl = -apart/2; xr = apart/2; yb = wide/2 + 14;
module block(x, y, z) cube([x, y, z], center = true);
module lying(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
piece("base", "plywood", pale) translate([0, 40, 12 + board/2]) { block(apart + 190, wide + 230, board); fillet(24, "upright"); fillet(4, "top"); }
for (x = [-1, 1], y = [-1, 1]) piece("rubber foot", "rubber", dark) translate([x*(apart/2 + 50), 40 + y*(wide/2 + 80), 0]) cylinder(d1 = 34, d2 = 40, h = 12);
piece("back plate", "plywood", teal) lying(yb, board) offset(16) offset(-16) polygon([[xl - 70, 12 + board], [xr + 70, 12 + board], [xr + 46, high + 34], [xr - 80, high - 18], [xl + 60, high - 18], [xl - 50, high - 18]]);
for (x = [-0.32, 0.32]) piece("brace", "plywood", teal) translate([x*apart, yb + board/2, 12 + board]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[0, 0], [84, 0], [0, high*0.55]]);
for (x = [xl, xr]) turns([x, 0, zc], [0, 1, 0]) { piece("roller", "hardwood", oak) translate([x, 0, zc]) rotate([90, 0, 0]) cylinder(d = drum, h = wide + 4, center = true);
  piece("shaft", "steel", steel) translate([x, yb + 34, zc]) rotate([90, 0, 0]) cylinder(d = 12, h = wide + 96); }
piece("platen", "plywood", pale) translate([0, 8.5, high - 2.4 - 13]) block(apart - drum - 24, wide + 11, 24);
piece("sanding belt", "bought", grit) lying(0, wide) difference() { hull() for (x = [xl, xr]) translate([x, zc]) circle(d = drum + 4); hull() for (x = [xl, xr]) translate([x, zc]) circle(d = drum + 0.6); }
piece("stop", "hardwood", oak) translate([xr - 90, 0, high + 24]) { block(18, wide + 60, 44); }
piece("stop arm", "steel", steel) translate([xr - 90, yb - 12, high + 8]) block(40, 6, 70);
piece("belt guard", "plywood", red) lying(-wide/2 - 12, 12) difference() { offset(14) offset(-14) polygon([[xl - 56, high - 14], [xr + 56, high - 14], [xr + 56, zc - drum/2 - 26], [xl - 56, zc - drum/2 - 26]]); }
for (x = [xl - 30, xr + 30]) piece("guard spacer", "wood", "#c08a50") translate([x + (x < 0 ? -20 : 20), -2, zc - drum/2 - 6]) block(18, wide + 14, 28);
piece("motor", "bought", dark) translate([xr, yb + board/2 + 6, zc]) rotate([-90, 0, 0]) { cylinder(d = 110, h = 130); translate([0, 0, 130]) cylinder(d1 = 110, d2 = 80, h = 14); translate([0, 0, -6]) cylinder(d = 60, h = 8); }
slides([-1, 0, 0], by = 12) { piece("tension arm", "hardwood", oak) translate([xl - 6, yb + board/2 + 9, zc]) { block(96, 18, 34); } piece("tension knob", "bought", red) translate([xl - 54, yb + board/2 + 9, zc]) rotate([0, -90, 0]) { cylinder(d = 10, h = 20); translate([0, 0, 18]) cylinder(d = 40, h = 16, $fn = 6); } }
piece("dust spout", "printed plastic", dark) translate([xl - 50, 0, zc + 4]) rotate([0, -90, 0]) difference() { union() { hull() { translate([-30, 0, 0]) block(24, wide + 2, 6); translate([-30, 0, 46]) cylinder(d = 52, h = 2); } translate([-30, 0, 46]) cylinder(d = 48, h = 46); } hull() { translate([-30, 0, -4]) block(16, wide - 6, 6); translate([-30, 0, 46]) cylinder(d = 44, h = 2); } translate([-30, 0, 40]) cylinder(d = 42, h = 99); }
piece("switch", "bought", dark) translate([-apart*0.1, -wide/2 - 26, 12 + board + 28]) block(64, 34, 56);
piece("start button", "bought", "#46a35f") translate([-apart*0.1 - 15, -wide/2 - 43, 12 + board + 30]) rotate([90, 0, 0]) cylinder(d = 20, h = 6);
piece("stop button", "bought", red) translate([-apart*0.1 + 15, -wide/2 - 43, 12 + board + 30]) rotate([90, 0, 0]) cylinder(d = 24, h = 10);
