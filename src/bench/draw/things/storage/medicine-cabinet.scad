// Medicine cabinet
// also: bathroom cabinet, first aid cabinet, wall cabinet, first aid box
// A shallow cabinet for the wall, with a panelled door, a lock that keeps children out, and an open shelf underneath.
place("wall");
width = 400;      // how wide it is
height = 480;     // how high the cabinet is
depth = 150;      // how deep it is
shelves = 2;      // how many shelves there are inside
open_shelf = 130; // how high the open shelf is
board = 18;       // how thick the boards are
holds(5, "bottles and boxes", "bottom");
in = width - 2*board; body = depth - board - 2; f = -depth; stile = 55; step = (height - board)/(shelves + 1); full = height + open_shelf;
for (s = [-1, 1]) piece("side", "wood", "#e9f1f0") translate([s*(width - board)/2, 0, 0]) rotate([90, 0, -90]) linear_extrude(board, center = true) polygon([[0, 0], [body*0.55, 0], [body, open_shelf*0.75], [body, full], [0, full]]);
piece("top", "wood", "#e9f1f0") translate([0, -body/2, full - board/2]) cube([in, body, board], center = true);
piece("bottom", "wood", "#e9f1f0") translate([0, -body/2, open_shelf + board/2]) cube([in, body, board], center = true);
piece("open shelf", "wood", "#e9f1f0") translate([0, -body*0.27, board/2]) cube([in, body*0.54, board], center = true);
piece("back", "plywood", "#d8e4e2") translate([0, -3, full/2]) cube([in, 6, full], center = true);
for (i = [1 : shelves]) piece("shelf", "wood", "#e9f1f0") translate([0, -body/2 - 1, open_shelf + board + i*step - board/2]) cube([in, body - 14, 12], center = true);
opens([width/2, f + board, 0], [0, 0, 1], by = 105) translate([0, f + board/2, open_shelf]) {
  for (s = [-1, 1]) piece("door stile", "wood", "#e9f1f0") translate([s*(width - stile)/2, 0, height/2]) cube([stile, board, height], center = true);
  for (z = [stile/2, height - stile/2]) piece("door rail", "wood", "#e9f1f0") translate([0, 0, z]) cube([width - 2*stile, board, stile], center = true);
  piece("door panel", "plywood", "#bcd6d2") translate([0, 2, height/2]) cube([width - 2*stile + 16, 6, height - 2*stile + 16], center = true);
  piece("cross", "plywood", "#2f8f5b") translate([0, -1, height/2]) rotate([90, 0, 0]) linear_extrude(6) { square([130, 44], center = true); square([44, 130], center = true); }
  piece("knob", "bought", "#8a8d90") translate([-width/2 + stile/2, -board/2, height*0.42]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [6, 0], [5, 10], [13, 15], [13, 21], [0, 25]]);
  piece("lock", "bought", "#c9a227") translate([-width/2 + stile/2, -board/2, height*0.55]) rotate([90, 0, 0]) { cylinder(d = 20, h = 4); translate([0, 0, 4]) cube([3, 11, 2], center = true); }
}
for (i = [0 : 2]) { piece("jar", "bought", ["#c8553d", "#8fbfd6", "#edae49"][i]) translate([(i - 1)*85 - 10, -body*0.27, board]) cylinder(d = 42, h = 55 + i*9); piece("jar lid", "bought", "#f7f5ef") translate([(i - 1)*85 - 10, -body*0.27, board + 55 + i*9]) cylinder(d = 38, h = 14); }
