// Table saw
// also: saw bench, circular saw table, cabinet saw, bench saw
// A round blade comes up through a flat table. You push the wood along the fence, which keeps the cut straight, and a clear guard covers the teeth.
place("floor");
width = 780;      // how wide the table is
depth = 680;      // how deep the table is
height = 860;     // how high the table is
blade = 250;      // how big the blade is
up = 62;          // how far the blade sticks up
board = 18;       // how thick the wood is
top = 24;         // how thick the table is
holds(40, "a sheet of plywood", "table");
teal = "#2f6f7f"; dark = "#26292d"; steel = "#c3c8cd"; red = "#cf3a2b"; bw = width*0.7; bd = depth*0.78; under = height - top; bx = -40; zc = height + up - blade/2; low = 70; ry = -depth/2 - 32;
module block(x, y, z) cube([x, y, z], center = true);
module slot(x, w, d, l = depth + 2) translate([x, 0, height - d/2 + 1]) block(w, l, d + 2);
for (s = [-1, 1]) { piece("side", "plywood", teal) translate([s*(bw - board)/2, 0, (low + under)/2]) block(board, bd, under - low);
  piece(s < 0 ? "front" : "back", "plywood", teal) translate([0, s*(bd - board)/2, (low + under)/2]) block(bw - 2*board, board, under - low); }
piece("bottom", "plywood", "#e2bd86") translate([0, 0, low + board/2]) block(bw - 2*board, bd - 2*board, board);
for (y = [-1, 1]) piece("foot rail", "wood", dark) translate([0, y*(bd/2 - 35), low/2]) block(bw, 69, low);
piece("table", "plywood", "#e8e3d6") translate([0, 0, under]) difference() { linear_extrude(top) offset(12) square([width - 24, depth - 24], center = true); translate([0, 0, -under]) { for (s = [-1, 1]) slot(bx + s*130, 19, 9); translate([bx, 0, height]) linear_extrude(12, center = true) offset(20) square([50, blade + 60], center = true); translate([bx, 0, height - 20]) linear_extrude(60, center = true) offset(6) square([40, blade + 30], center = true); } }
piece("insert", "aluminium", red) translate([bx, 0, height - 6]) linear_extrude(6) difference() { offset(19.6) square([50, blade + 60], center = true); square([6, blade + 30], center = true); }
turns([bx, 0, zc], [1, 0, 0]) piece("blade", "bought", steel) translate([bx, 0, zc]) rotate([0, 90, 0]) linear_extrude(2.6, center = true) polygon([for (i = [0 : 79]) (i % 2 ? blade/2 : blade/2 - 6)*[cos(i*4.5), sin(i*4.5)]]);
piece("motor", "bought", dark) translate([bx + 8, 0, zc]) { rotate([0, 90, 0]) { cylinder(d = 46, h = 60); translate([0, 0, 50]) cylinder(d = 130, h = 170); } translate([110, 0, (under - zc)/2]) block(120, 110, under - zc); }
piece("riving knife", "steel", "#8d9298") translate([bx, 0, 0]) rotate([90, 0, 90]) linear_extrude(2, center = true) difference() { polygon([[blade/2 + 2, height - 60], [blade/2 + 30, height - 60], [blade/2 + 30, height + 60], [blade/2 - 4, height + up + 42], [blade/2 - 40, height + up + 42], [blade/2 - 20, height + 50]]); translate([0, zc]) circle(d = blade + 6); }
piece("blade guard", "clear plastic", "#ffcf9e") translate([bx, 0, height]) rotate([90, 0, 90]) difference() { linear_extrude(46, center = true) offset(14) offset(-14) polygon([[-blade/2 - 20, 16], [-blade/2 + 40, up + 48], [blade/2 + 20, up + 48], [blade/2 + 20, 16]]); translate([0, -5, 0]) linear_extrude(40, center = true) offset(12) offset(-12) polygon([[-blade/2 - 12, 10], [-blade/2 + 44, up + 48], [blade/2 + 15, up + 48], [blade/2 + 15, 10]]); }
for (y = [-1, 1]) piece("rail", "steel", steel) translate([0, y*(depth/2 + 20), height - 34]) rotate([0, 90, 0]) linear_extrude(width, center = true) difference() { square(40, center = true); square(36, center = true); }
slides([1, 0, 0], by = 90) translate([bx + 190, 0, height]) {
  piece("fence", "aluminium", steel) translate([0, 0, 38]) rotate([90, 0, 0]) linear_extrude(depth + 40, center = true) difference() { square([44, 74], center = true); square([40, 70], center = true); }
  piece("fence head", "bought", red) translate([0, ry - 20, 8]) { block(170, 26, 66); translate([0, 12, 30]) block(170, 40, 12); }
  piece("fence lever", "bought", dark) translate([0, ry - 32, -8]) rotate([35, 0, 0]) { translate([0, 0, -45]) cylinder(d = 14, h = 60); translate([0, 0, -50]) sphere(d = 32); }
}
turns([bw*0.18, 0, height - 230], [0, 1, 0]) translate([bw*0.18, -bd/2, height - 230]) rotate([90, 0, 0]) piece("hand wheel", "bought", dark) { cylinder(d = 26, h = 36); translate([0, 0, 26]) rotate_extrude() translate([68, 0]) circle(d = 16); for (a = [0 : 120 : 240]) rotate(a) translate([0, -7, 20]) cube([66, 14, 9]); translate([0, 60, 26]) cylinder(d = 18, h = 42); }
translate([-bw*0.28, -bd/2, height - 200]) { piece("switch", "bought", dark) translate([0, -20, 0]) block(90, 40, 130); piece("stop button", "bought", red) translate([0, -40, -18]) rotate([90, 0, 0]) cylinder(d = 58, h = 14); piece("start button", "bought", "#3f9b57") translate([0, -40, 42]) rotate([90, 0, 0]) cylinder(d = 24, h = 6); }
