// Balance bike
// also: running bike, toddler bike, bike without pedals, wooden balance bike
// A small bike without pedals. The child sits, pushes with both feet and learns to balance. The plywood frame bolts together.
place("outside");
wheel = 290;      // how big the wheels are
base = 560;       // how far apart the wheels are
seat = 350;       // how high the seat is
bar = 360;        // how wide the handlebar is
grip = 530;       // how high the handlebar is
ply = 15;         // how thick the plywood is
holds(25, "a child", "seat");
R = wheel/2; tw = 44; ry = base*0.42; fy = ry - base; x = tw/2 + 12 + ply/2; hy = fy + 95; hz = seat + 40; c = "#4fa3a5"; dark = "#2b2d30"; oak = "#d9a566"; lean = atan(95/(hz - R)); s0 = seat - 40;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module turn90() rotate([0, 90, 0]) children();
module wheel_at(y) turns([0, y, R], [1, 0, 0]) translate([0, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - tw/2, 0]) circle(d = tw, $fn = 12); piece("wheel", "bought", "#f2c230") difference() { union() { difference() { cylinder(d = wheel - 2*tw + 12, h = 30, center = true, $fn = 40); cylinder(d = wheel - 2*tw - 14, h = 50, center = true, $fn = 40); } for (a = [0 : 60 : 300]) rotate(a) translate([0, -7, -5]) cube([R - tw - 2, 14, 10]); cylinder(d = 38, h = 48, center = true); } } piece("axle", "bought", "#c9ced3") cylinder(d = 10, h = 2*x + ply + 26, center = true); }
wheel_at(fy); wheel_at(ry);
for (s = [-1, 1]) { piece("frame side", "plywood", oak) translate([s*x, 0, 0]) side(ply) difference() { union() { hull() { translate([ry, R]) circle(r = 30); translate([ry - 60, s0 - 30]) circle(r = 30); } hull() { translate([ry - 20, s0 - 24]) circle(r = 24); translate([hy + 60, hz - 45]) circle(r = 45); } hull() { translate([ry - 40, R + 40]) circle(r = 34); translate([hy + 90, hz - 62]) circle(r = 30); } } hull() { translate([ry - 85, R + 98]) circle(r = 17); translate([ry - 200, R + 133]) circle(r = 13); } }
  piece("fork side", "plywood", c) translate([s*(x + ply + 1), 0, 0]) side(ply) hull() { translate([fy, R]) circle(r = 28); translate([fy + (grip - R)*tan(lean), grip]) circle(r = 26); } }
piece("head block", "hardwood", "#8a5a34") translate([0, hy + 52, hz - 45]) cube([2*x - ply, 60, 80], center = true);
translate([0, hy, hz - 45]) rotate([-lean, 0, 0]) { piece("steering post", "bought", "#c9ced3") translate([0, 45, -74]) cylinder(d = 12, h = 148); for (z = [-59, 59]) piece(z > 0 ? "top fork block" : "low fork block", "hardwood", "#8a5a34") translate([0, 18, z]) cube([2*x + ply + 2, 84, 30], center = true); }
piece("seat block", "hardwood", "#8a5a34") translate([0, ry - 80, s0 - 24]) cube([2*x - ply, 120, 44], center = true);
piece("seat", "plywood", oak) translate([0, ry - 70, seat - 40]) linear_extrude(ply) hull() { translate([0, 70]) circle(d = 150); translate([0, -100]) circle(d = 90); }
piece("seat pad", "foam", "#e4572e") translate([0, ry - 70, seat - 40 + ply]) linear_extrude(25, scale = 0.9) hull() { translate([0, 70]) circle(d = 146); translate([0, -100]) circle(d = 86); }
piece("handlebar", "hardwood", "#8a5a34") translate([0, fy + (grip - R)*tan(lean), grip]) turn90() cylinder(d = 25, h = bar, center = true);
for (s = [-1, 1]) piece("grip", "rubber", "#e4572e") translate([s*(bar/2 - 47), fy + (grip - R)*tan(lean), grip]) turn90() difference() { cylinder(d = 34, h = 100, center = true); translate([0, 0, -s*4]) cylinder(d = 25, h = 100, center = true); }
