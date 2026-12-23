// Router table
// also: routing table, router bench, table for a router, shaper table
// A router hangs upside down under the table, with its cutter poking through. You slide the wood along the fence to shape its edge.
place("desk");
width = 620;      // how wide the top is
depth = 430;      // how deep the top is
height = 340;     // how high the top is
top = 24;         // how thick the top is
fence = 90;       // how high the fence is
router = 90;      // how wide the router is
board = 18;       // how thick the wood is
holds(12, "the wood you're shaping", "top");
teal = "#2f6f7f"; steel = "#c3c8cd"; dark = "#26292d"; red = "#cf3a2b"; under = height - top; sx = width/2 - 55; bd = depth - 50; fy = 14;
module block(x, y, z) cube([x, y, z], center = true);
for (s = [-1, 1]) piece("side", "plywood", teal) translate([s*sx, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { translate([-bd/2, 0]) square([bd, under]); offset(20) offset(-20) translate([-bd/2 + 60, -30]) square([bd - 120, 90]); }
piece("back", "plywood", teal) translate([0, bd/2 - board/2, under/2 + 40]) block(2*sx - board, board, under - 80);
piece("bottom", "plywood", "#e2bd86") translate([0, 0, 80 - board/2]) block(2*sx - board, bd, board);
piece("top", "plywood", "#e8cfa0") translate([0, 0, under]) difference() { linear_extrude(top) offset(18) square([width - 36, depth - 36], center = true); translate([0, -20, top - 6]) linear_extrude(9) offset(12) square([206, 146], center = true); translate([0, -20, -1]) linear_extrude(99) offset(8) square([170, 112], center = true); translate([0, -depth/2 + 45, top - 9]) linear_extrude(12) square([width + 2, 20], center = true); }
piece("track", "aluminium", steel) translate([0, -depth/2 + 45, height - 9]) rotate([90, 0, 90]) linear_extrude(width, center = true) difference() { translate([-10, 0]) square([20, 9]); translate([-7.5, 2]) square([15, 4]); translate([-4, 2]) square([8, 9]); }
piece("insert plate", "aluminium", "#8d9298") translate([0, -20, height - 6]) linear_extrude(6) difference() { offset(11.6) square([206, 146], center = true); circle(d = 46); for (x = [-1, 1], y = [-1, 1]) translate([x*92, y*62]) circle(d = 6); }
piece("router", "bought", "#d7a521") translate([0, -20, 0]) { translate([0, 0, height - 18]) cylinder(d = 150, h = 12); translate([0, 0, height - 66]) cylinder(d = router, h = 50); translate([0, 0, height - 190]) cylinder(d = router - 6, h = 126); translate([0, 0, height - 206]) cylinder(d1 = router*0.6, d2 = router - 6, h = 17); for (s = [-1, 1]) translate([s*(router/2 + 18), 0, height - 52]) { rotate([0, 90, 0]) cylinder(d = 14, h = 44, center = true); translate([s*22, 0, 0]) sphere(d = 40); } }
turns([0, -20, 0], [0, 0, 1]) piece("router bit", "bought", steel) translate([0, -20, height - 6]) { cylinder(d = 12, h = 14); translate([0, 0, 12]) intersection() { rotate_extrude() polygon([[0, 0], [8, 0], [9, 8], [15, 15], [19, 18], [19, 24], [0, 24]]); union() { block(44, 9, 99); cylinder(d = 13, h = 30); } } }
slides([0, 1, 0], by = 60) translate([0, fy, height]) {
  piece("fence base", "plywood", "#d9b382") translate([0, 45, board/2]) { block(width - 10, 90, board); cut() translate([0, -45, 0]) block(70, 80, 99); for (s = [-1, 1]) cut() translate([s*(width/2 - 70), 14, 0]) linear_extrude(99, center = true) hull() { translate([0, -22]) circle(d = 8); translate([0, 22]) circle(d = 8); } }
  piece("fence back", "plywood", "#d9b382") translate([0, 27, board + (fence - board)/2]) difference() { block(width - 10, board, fence - board); translate([0, 0, -(fence - board)/2]) block(76, 99, 90); }
  for (s = [-1, 1]) { piece("fence face", "wood", "#c08a50") translate([s*(width/4 + 11), 9, fence/2]) block(width/2 - 32, 18, fence);
    piece("gusset", "plywood", "#d9b382") for (x = [0.26]) translate([s*width*x, 36, board]) rotate([90, 0, 90]) linear_extrude(12, center = true) polygon([[0, 0], [50, 0], [0, fence - board]]);
    piece("fence knob", "bought", red) translate([s*(width/2 - 70), 59, board]) { cylinder(d = 24, h = 6); cylinder(d = 8, h = 20); translate([0, 0, 16]) cylinder(d = 40, h = 16, $fn = 5); } }
  piece("dust port", "printed plastic", dark) translate([0, 36, board]) rotate([-90, 0, 0]) translate([0, -36, 0]) difference() { union() { translate([0, 0, 2]) block(104, 71, 4); cylinder(d = 58, h = 60); } translate([0, 0, -1]) cylinder(d = 52, h = 99); }
  piece("bit guard", "clear plastic", "#ffb99a") translate([0, -22, fence - 32]) block(120, 62, 5);
}
translate([-sx*0.55, -bd/2, 0]) { piece("switch", "bought", dark) translate([0, 0, under - 60]) block(74, 40, 100); piece("off button", "bought", red) translate([0, -20, under - 80]) rotate([90, 0, 0]) cylinder(d = 36, h = 14); piece("on button", "bought", "#3f9b57") translate([0, -20, under - 34]) rotate([90, 0, 0]) cylinder(d = 22, h = 6); piece("switch rail", "plywood", teal) translate([sx*0.55, 9, under - 60]) block(2*sx - board, board, 120); }
