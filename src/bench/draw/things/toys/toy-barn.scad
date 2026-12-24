// Toy barn
// also: toy farm, farm set, play farm, toy stable, wooden barn
// A red wooden barn with big doors that swing open, a silo beside it, and a cow, a sheep and a pig in the yard.
place("floor");
wide = 320;       // how wide the barn is
deep = 260;       // how deep the barn is
wall = 150;       // how high the walls are
roof = 130;       // how high the roof is
door = 120;       // how wide the two doors are together
silo = 96;        // how wide the silo is
board = 9;        // how thick the wood is
b = board; W = wide/2; D = deep/2; H = wall + roof; red = "#b8322c"; white = "#fdf8ee"; grey = "#59616b"; green = "#8fbf6a"; dh = wall*0.86; dark = "#2d2a28"; yard = 170; plain = "#d9a866";
module front(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
/* The end walls have a roof with two slopes on each side. */
line = [[-W, wall], [-W*0.62, wall + roof*0.68], [0, H], [W*0.62, wall + roof*0.68], [W, wall]];
module end_() polygon(concat([[-W, 0]], line, [[W, 0]]));
piece("yard", "plywood", green) translate([silo*0.6, -yard/2, -b]) linear_extrude(b) { square([wide + silo*1.2 + 60, deep + yard + 40], center = true); fillet(40); }
piece("front", "plywood", red) front(-D + b, b) difference() { end_(); translate([-door/2, -1]) square([door, dh + 1]); translate([-23, wall + roof*0.24]) square([46, 50]); }
piece("back", "plywood", red) front(D, b) end_();
for (s = [-1, 1]) piece("side", "plywood", red) { translate([s*(W - b/2), 0, wall/2]) cube([b, deep - 2*b, wall], center = true); for (k = [-1, 1]) cut() translate([s*W, k*deep*0.22, wall*0.6]) cube([99, 46, 46], center = true); }
for (s = [-1, 1], k = [-1, 1]) piece("window frame", "plywood", white) translate([s*(W + 1.5), k*deep*0.22, wall*0.6]) difference() { cube([3, 62, 62], center = true); for (u = [-1, 1], v = [-1, 1]) translate([0, u*11.5, v*11.5]) cube([9, 17, 17], center = true); }
/* Four roof boards, two on each side. Each is as thick as the walls and sticks out at the ends. */
function up(p, q) = b*[p[1] - q[1], q[0] - p[0]]/norm(q - p);
o1 = line[0] + up(line[0], line[1]); mid = line[1] + [-b*0.62, b*0.86]; top = [0, H + b*1.16];
for (s = [0, 1]) mirror([s, 0, 0]) { low = line[0] - (line[1] - line[0])*0.16; piece("lower roof", "plywood", grey) front(D + 16, deep + 32) polygon([low, line[1], mid, low + up(line[0], line[1])]); piece("upper roof", "plywood", grey) front(D + 16, deep + 32) polygon([line[1], line[2], top, mid]);
  opens([-door/2, -D, 0], [0, 0, -1], by = 110) { piece("door", "plywood", red) front(-D, b) translate([-door/2 + 1, 2]) square([door/2 - 2, dh - 2]);
    piece("door cross", "plywood", white) front(-D - b, 3) translate([-door/4, dh/2]) { w = door/2 - 2; h = dh - 4; difference() { square([w, h], center = true); square([w - 14, h - 14], center = true); } for (m = [0, 1]) mirror([m, 0]) polygon([[-w/2 + 1, -h/2 + 1], [-w/2 + 10, -h/2 + 1], [w/2 - 1, h/2 - 10], [w/2 - 1, h/2 - 1], [w/2 - 10, h/2 - 1], [-w/2 + 1, -h/2 + 10]]); } } }
piece("loft frame", "plywood", white) front(-D, 3) translate([0, wall + roof*0.24 + 25]) difference() { square([62, 66], center = true); square([46, 50], center = true); }
piece("hay", "yarn", "#e9c25a") { translate([0, -D + b/2 + 14, wall + roof*0.24 + 17]) cube([44, 50, 34], center = true); fillet(8); }
piece("loft floor", "plywood", plain) translate([0, 0, wall + roof*0.24 - b/2]) cube([wide - 2*b, deep - 2*b, b], center = true);
/* The silo: a tube with a round top. */
translate([W + silo*0.5 + 14, D*0.2, 0]) { piece("silo", "cardboard", "#d5dbe1") difference() { cylinder(d = silo, h = H*0.9); translate([0, 0, -1]) cylinder(d = silo - 8, h = H); } piece("silo top", "wood", red) translate([0, 0, H*0.9]) difference() { sphere(d = silo + 6); translate([0, 0, -99]) cube([999, 999, 198], center = true); } for (z = [0.2, 0.45, 0.7]) piece("silo band", "card", grey) translate([0, 0, H*z]) difference() { cylinder(d = silo + 2, h = 8); translate([0, 0, -1]) cylinder(d = silo, h = 10); } }
/* Animals sawn from thick wood: two legs, a body and a head. */
module beast(x, y, k, body, face, name) translate([x, y, 0]) { piece(name, "hardwood", body) { front(11, 22) scale(k) { polygon([[-34, 0], [-22, 0], [-19, 20], [19, 20], [22, 0], [34, 0], [36, 46], [30, 54], [-32, 54], [-37, 44]]); fillet(5); } fillet(3, "front, back"); }
  piece(str(name, "'s head"), "hardwood", face) { translate([-40*k, 0, 54*k]) { cube([26*k, 24, 24*k], center = true); fillet(5); } cut() front(11, 22) scale(k) polygon([[-37, 44], [-32, 54], [30, 54], [30, 0], [-34, 0]]); }
  piece("ears", "felt", face) translate([-36*k, 0, 66*k]) cube([8*k, 40, 3], center = true); }
beast(-W*0.62, -D - 60, 1.15, white, white, "cow"); beast(W*0.42, -D - 74, 0.8, "#f5ead0", dark, "sheep"); beast(W*1.15, -D - 46, 0.72, "#f4a6b4", "#f4a6b4", "pig");
for (q = [[-24, 40, 24], [8, 34, 17], [22, 48, 13]]) piece("cow patch", "felt", dark) front(-D - 60 - 11, 2) translate([-W*0.62 + q[0]*1.1, q[1]*1.15 - 4]) circle(d = q[2]);
