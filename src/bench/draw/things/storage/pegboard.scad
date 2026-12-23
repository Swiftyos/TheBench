// Pegboard
// also: peg board, tool pegboard, perforated board, hook board, craft room pegboard
// A board full of holes, held a little off the wall so that hooks can go in anywhere. Move a hook and the whole wall changes.
place("wall");
width = 760;      // how wide it is
height = 540;     // how high it is
pitch = 36;       // how far apart the holes are
hole = 6;         // how big the holes are
hook = 50;        // how long the hooks are
holds(10, "tools", "hook");
t = 6; b = 18; f = -b - t; nx = floor((width - 50)/pitch); nz = floor((height - 50)/pitch); c = "#8a9196";
function X(i) = (min(i, nx) - nx/2)*pitch; function Z(k) = height/2 + (min(k, nz) - nz/2)*pitch;
piece("board", "plywood", "#f0d9a8") translate([0, -b, 0]) rotate([90, 0, 0]) linear_extrude(t) difference() { translate([0, height/2]) offset(10) square([width - 20, height - 20], center = true); for (i = [0 : nx], k = [0 : nz]) translate([X(i), Z(k)]) circle(d = hole, $fn = 8); }
for (z = [10 + 22, height - 32]) piece("batten", "wood", "#c08a4d") translate([0, -b/2, z]) cube([width - 24, b, 14], center = true);
for (s = [-1, 1]) piece("upright batten", "wood", "#c08a4d") translate([s*(width/2 - 19), -b/2, height/2]) cube([14, b, height - 78], center = true);
module peg(i, k, l) piece("hook", "bought", c) translate([X(i), f, Z(k)]) { translate([0, t + 4, 0]) rotate([90, 0, 0]) cylinder(d = 5, h = l + t + 4); translate([0, -l, 0]) sphere(d = 5); translate([0, -l, 0]) rotate([14, 0, 0]) cylinder(d = 5, h = 14); }
module flat(i, k, y, h, dz) translate([X(i), f - y, Z(k) + dz]) rotate([90, 0, 0]) linear_extrude(h, center = true) children();
for (i = [2, 3]) peg(i, nz - 1, hook);
piece("hammer handle", "bought", "#c8553d") translate([X(2.5), f - 24, Z(nz - 1) + 16.4 - 200]) scale([1, 0.8, 1]) cylinder(d1 = 34, d2 = 22, h = 200);
piece("hammer head", "bought", "#4b5156") translate([X(2.5), f - 24, Z(nz - 1) + 2.5 + 14]) rotate([0, 90, 0]) { translate([0, 0, -30]) cylinder(d = 28, h = 62); translate([0, 0, -52]) cylinder(d = 34, h = 24); translate([0, 0, 30]) hull() { cylinder(d = 28, h = 1); translate([10, 0, 46]) cube([4, 28, 4], center = true); } }
for (i = [0 : 3]) { l = 170 - i*26; peg(7 + i*2, nz - 1, 26); piece("spanner", "bought", "#aeb7bc") flat(7 + i*2, nz - 1, 12, 6, 2.5 - 9) { difference() { circle(d = 34); circle(d = 18); } translate([-7, -l]) square([14, l - 13]); translate([0, -l - 10]) difference() { circle(d = 36); translate([-8, -30]) square([16, 30]); } } }
peg(16, nz - 2, hook); piece("roll of tape", "bought", "#3a8fb7") flat(16, nz - 2, 26, 34, 2.5 - 28) difference() { circle(d = 100); circle(d = 56); }
for (i = [10, 11]) peg(i, nz - 8, hook); piece("scissors", "bought", "#e07a3f") flat(10.5, nz - 8, 24, 8, 2.5 - 8) for (s = [-1, 1]) { difference() { translate([s*18, -14]) scale([0.72, 1]) circle(d = 56); translate([s*18, -14]) scale([0.72, 1]) circle(d = 36); } polygon([[s*4, -34], [s*24, -36], [s*7, -78], [-s*3, -72]]); }
piece("scissor blades", "bought", "#c3cbd0") flat(10.5, nz - 8, 24, 5, 2.5 - 78) polygon([[-7, 0], [7, 0], [7, -30], [0, -100], [-7, -30]]);
w = 6*pitch; d = 110; translate([X(3), f, Z(2) - 40]) { piece("small shelf", "plywood", "#3f7f8c") translate([0, -d/2, 0]) cube([w, d, 9], center = true); piece("shelf back", "plywood", "#3f7f8c") translate([0, -4.5, 45]) cube([w, 9, 81], center = true); piece("shelf front", "plywood", "#3f7f8c") translate([0, -d + 4.5, 19.5]) cube([w, 9, 30], center = true);
  for (i = [-1, 0, 1]) { piece("jar", "bought", ["#edae49", "#d1495b", "#66a182"][i + 1]) translate([i*62, -d/2, 4.5]) cylinder(d = 50, h = 60); piece("jar lid", "bought", "#c3cbd0") translate([i*62, -d/2, 64.5]) cylinder(d = 52, h = 12); } }
