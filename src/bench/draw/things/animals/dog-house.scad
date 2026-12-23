// Dog house
// also: doghouse, dog kennel, kennel, outdoor dog house
// Boards on a light frame, off the cold ground on two runners. The doorway is low, so the warmth stays in, and the roof lifts off for cleaning.
place("outside");
width = 700;      // how wide it is
depth = 850;      // how deep it is
wall = 500;       // how high the walls are
pitch = 34;       // how steep the roof is, degrees
door = 300;       // how wide the doorway is
rows = 5;         // how many boards there are up each side
board = 22;       // how thick the boards are
W = width; D = depth; st = 47; z0 = 47 + 18; z1 = z0 + wall; tp = tan(pitch); over = 80; b = wall/rows; len = (W/2 + over)/cos(pitch); red = "#c0392b"; c = "#e9dcc0";
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
function T(x) = z1 + (W/2 - x)*tp;
for (s = [-1, 1]) { piece("runner", "wood", "#6b4a2c") translate([s*(W/2 - 80), 0, 23.5]) cube([75, D, 47], center = true);
  for (y = [-1, 1]) piece("corner post", "wood", "#b98a57") translate([s*(W/2 - board - st/2), y*(D/2 - board - st/2), z0 + (wall - 30)/2]) cube([st, st, wall - 30], center = true);
  for (i = [0 : rows - 1]) piece("side board", "wood", c) translate([s*(W - board)/2, 0, z0 + b*(i + 0.5)]) cube([board, D - 2*board, b - 2], center = true); }
piece("floor", "plywood", "#d9b382") translate([0, 0, 56]) cube([W, D, 18], center = true);
gable = ceil((T(0) - z0)/b);
for (s = [-1, 1], i = [0 : gable - 1]) { z = z0 + b*i; piece(s < 0 ? "front board" : "back board", "wood", c) translate([0, s*(D - board)/2, 0]) flat(board) intersection() { difference() { polygon([[-W/2, z0], [W/2, z0], [W/2, z1], [0, T(0)], [-W/2, z1]]); if (s < 0) { translate([-door/2, z0 - 1]) square([door, wall*0.56]); translate([0, z0 + wall*0.56]) circle(d = door); } } translate([-W/2, z]) square([W, b - 2]); } }
for (y = [-1, 1]) piece("gable batten", "wood", "#b98a57") translate([0, y*(D/2 - board - st/2), 0]) flat(st) polygon([[-W/2 + board + 10, z1 - 28], [W/2 - board - 10, z1 - 28], [W/2 - board - 10, z1 + 8], [0, T(0) - 6], [-W/2 + board + 10, z1 + 8]]);
for (s = [-1, 1]) piece("roof cover", "plywood", red) translate([0, 0, T(0)]) rotate([0, s*pitch, 0]) translate([s*len/2, -20, 6]) cube([len, D + 160, 12], center = true);
piece("ridge strip", "aluminium", "#c3c8cc") flat(D + 160) translate([0, T(0) + 12/cos(pitch)]) polygon([[-60, -60*tp], [0, 0], [60, -60*tp], [60, -60*tp + 2], [0, 2.4], [-60, -60*tp + 2]]);
piece("bone sign", "plywood", "#f2c230") translate([0, -D/2, z0 + wall*0.56 + door/2 + 62]) flat(6) translate([0, 0, 3]) { square([130, 44], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*72, y*18]) circle(d = 46); }
piece("name", "card", "#3a2a1c") translate([0, -D/2 - 6, z0 + wall*0.56 + door/2 + 62]) rotate([90, 0, 0]) linear_extrude(1) text("REX", size = 34, halign = "center", valign = "center");
