// Insect hotel
// also: bug hotel, bee hotel, insect house, bug house
// A wooden house full of holes and gaps. Wild bees nest in the canes, ladybirds creep between the slats, and lacewings go behind the red front.
place("wall");
width = 500;      // how wide it is
cell = 136;       // how high each room is
deep = 130;       // how deep it is
board = 22;       // how thick the wood is
canes = 5;        // how many canes there are side by side
pitch = 42;       // how steep the roof is, degrees
cw = (width - 4*board)/3; ze = 3*board + 2*cell; d = min(cw, cell)/canes; tp = tan(pitch); g = "#c79a63"; len = (width/2 + 45)/cos(pitch);
module room(c, r) translate([(c - 1)*(cw + board), 0, board + r*(cell + board)]) children();
module holes(l, t) for (h = l) translate([h[0], 0, h[1]]) rotate([90, 0, 0]) cylinder(d = h[2], h = t, center = true);
grid = [for (x = [-1.5 : 1.5], z = [0.5 : 3.5]) [x*cw/4, z*cell/4, 8 + 2*((x + z + 9) % 2)*1.5]];
for (z = [0, board + cell, 2*(board + cell)]) piece("shelf", "wood", g) translate([0, 0, z + board/2]) cube([width - 2*board, deep, board], center = true);
for (s = [-1, 1]) { piece("side", "wood", g) translate([s*(width - board)/2, 0, ze/2]) cube([board, deep, ze], center = true);
  for (r = [0, 1]) piece("divider", "wood", g) room(1, r) translate([s*(cw + board)/2, 0, cell/2]) cube([board, deep, cell], center = true);
  piece("roof board", "wood", "#3f6f5a") translate([0, 0, ze + width/2*tp]) rotate([0, s*pitch, 0]) translate([s > 0 ? 0 : -len, -deep/2 - 30, 0]) cube([len, deep + 38, board]); }
piece("back", "plywood", "#b98a57") translate([0, deep/2 + 4, 0]) rotate([90, 0, 0]) linear_extrude(6, center = true) polygon([[-width/2, 0], [width/2, 0], [width/2, ze], [0, ze + width/2*tp - 2], [-width/2, ze]]);
for (z = [0, 1]) piece("brick", "brick", "#b5533a") room(0, 0) translate([0, 10, (z + 0.5)*cell/2]) difference() { cube([cw, deep - 24, cell/2], center = true); holes([for (x = [-1 : 1]) [x*cw*0.3, 0, 24]], 300); }
for (x = [0 : canes - 1], z = [0 : canes - 1]) piece("cane", "bamboo", (x + z) % 2 == 0 ? "#d9b96a" : "#c2a052") room(1, 0) translate([(x - (canes - 1)/2)*d, 0, (z + 0.5)*d]) rotate([90, 0, 0]) difference() { cylinder(d = d, h = deep - 10 - 12*((x*3 + z) % 3), center = true, $fn = 14); cylinder(d = d - 8, h = 300, center = true, $fn = 10); }
for (i = [0 : 4]) piece("slat", "plywood", "#a9855a") room(2, 0) translate([(i - 2)*cw/5, 0, cell/2]) cube([12, deep - 15, cell], center = true);
piece("drilled block", "wood", "#e2c08d") room(0, 1) translate([0, 5, 0]) difference() { translate([0, 0, cell/2]) cube([cw, deep - 14, cell], center = true); holes(grid, 300); }
piece("red front", "plywood", "#d23c2f") room(1, 1) translate([0, -deep/2 + 12, 0]) rotate([90, 0, 0]) linear_extrude(9) difference() { translate([-cw/2, 0]) square([cw, cell]); for (i = [-1.5 : 1.5]) translate([i*cw*0.22, cell/2]) square([10, cell*0.7], center = true); }
piece("straw", "bought", "#e3c55f") room(1, 1) translate([0, 10, cell/2]) cube([cw, deep - 40, cell], center = true);
for (x = [-1, 1], z = [0, 1]) piece("pine cone", "bought", "#7a5233") room(2, 1) translate([x*cw/4, 0, (z + 0.5)*cell/2]) rotate([90, 0, 0]) for (k = [0 : 4]) translate([0, 0, k*20 - 50]) cylinder(d1 = cell*[0.4, 0.5, 0.48, 0.36, 0.2][k], d2 = cell*[0.3, 0.38, 0.34, 0.22, 0.08][k], h = 26, $fn = 9);
piece("drilled log", "wood", "#caa06a") difference() { rotate([90, 0, 0]) linear_extrude(deep - 16, center = true) polygon([[-width/2 + 6/tp + 1, ze], [width/2 - 6/tp - 1, ze], [0, ze + width/2*tp - 6]]); holes([for (z = [0 : 4], x = [z - 5 : 5 - z]) if ((x + z + 20) % 2 == 1) [x*32, ze + 24 + z*34, 9 + 3*((x + 9) % 3)]], 400); }
