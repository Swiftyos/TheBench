// Bike trailer
// also: bicycle trailer, cargo trailer for a bike, shopping trailer, bike cart
// A light box on two wheels that a bike pulls. The arm goes round the back wheel and clips on beside it. The flag helps drivers see it.
place("outside");
length = 820;     // how long the box is
width = 560;      // how wide the box is
side = 230;       // how high the sides are
wheel = 400;      // how big the wheels are
arm = 640;        // how far the arm reaches forward
flag = 850;       // how high the flag flies above the box
spokes = 16;      // how many spokes each wheel has
holds(50, "a child or the shopping", "floor");
R = wheel/2; tw = 40; ply = 12; W = width/2; L = length/2; fb = R + 8; zf = fb + 25; oak = "#d9a566"; dark = "#2b2d30"; steel = "#c9ced3"; c = "#2f7d8a"; xw = W + 60; za = fb + 12.5;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 16); }
module turn90() rotate([0, 90, 0]) children();
module bar(n, l) piece(n, "steel", dark) difference() { cube([25, l, 25], center = true); cube([21, l + 2, 21], center = true); }        // a square tube along y
turns([0, 0, R], [1, 0, 0]) { piece("axle", "steel", steel) translate([0, 0, R]) turn90() cylinder(d = 16, h = 2*xw + 70, center = true);
  for (s = [-1, 1]) translate([s*xw, 0, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - tw/2, 0]) circle(d = tw, $fn = 10); piece("rim", "aluminium", steel) rotate_extrude($fn = 40) translate([R - tw - 11, -12]) square([14, 24]);
    piece("spokes", "bought", steel) for (i = [0 : spokes - 1]) rotate(i*360/spokes) translate([0, i % 4 < 2 ? 17 : -17, 0]) rotate([0, i % 2 == 0 ? 80 : 100, 0]) cylinder(d = 3, h = R - tw - 6, $fn = 5);
    piece("hub", "bought", "#8d9298") difference() { cylinder(d = 42, h = 56, center = true); cylinder(d = 16, h = 60, center = true); } } }
for (s = [-1, 1]) { translate([s*(W - 50), 0, za]) bar("long frame bar", length); piece("axle block", "hardwood", oak) translate([s*(W - 50), 0, fb - 24]) difference() { cube([44, 90, 48], center = true); translate([0, 0, 16]) turn90() cylinder(d = 16, h = 60, center = true); }
  piece("side", "plywood", oak) translate([s*(W - ply/2), 0, zf + ply + side/2]) rotate([90, 0, 90]) linear_extrude(ply, center = true) difference() { square([length, side], center = true); translate([0, side/2 - 45]) offset(14) square([90, 6], center = true); }
  piece(s < 0 ? "front end" : "back end", "plywood", c) translate([0, s*(L - ply/2), zf + ply + side/2]) cube([width - 2*ply, ply, side], center = true);
  piece("red light", "bought", "#e02b20") translate([s*(W - 70), L + 7, zf + ply + side - 50]) rotate([90, 0, 0]) cylinder(d = 50, h = 14, center = true); }
for (y = [-L + 50, 0, L - 50]) translate([0, y, za]) rotate(90) bar("cross frame bar", width - 125);
piece("floor", "plywood", oak) translate([0, 0, zf + ply/2]) cube([width, length, ply], center = true);
xa = W*0.4; ya = -L - arm; p = [[xa, -L + 120, fb - 15], [xa, -L - arm*0.35, fb - 15], [xa*0.15, ya + 60, fb - 15]];
piece("tow arm", "steel", c) { difference() { union() { rod(p[0], p[1], 30); rod(p[1], p[2], 30); translate(p[1]) sphere(d = 30, $fn = 16); } rod(p[0] - [0, 1, 0], p[1], 27); rod(p[1], p[2] + 0.01*(p[2] - p[1]), 27); } }
piece("hitch", "bought", "#e4572e") translate(p[2] + [-3, -26, 0]) { cube([34, 56, 34], center = true); translate([0, -36, 0]) turn90() difference() { cylinder(d = 44, h = 26, center = true); cylinder(d = 12, h = 30, center = true); } }
piece("arm clamp", "bought", dark) translate([xa, -L + 50, fb - 12]) difference() { cube([44, 40, 40], center = true); translate([0, 0, -3]) rotate([90, 0, 0]) cylinder(d = 30, h = 50, center = true); translate([0, 0, 24.5]) cube([50, 50, 25], center = true); }
piece("prop stand", "steel", dark) { rod([xa, -L - arm*0.35, fb - 29], [xa, -L - arm*0.35 - 30, 6], 16); translate([xa, -L - arm*0.35 - 30, 3]) cylinder(d = 60, h = 6, center = true); }
piece("flag pole", "bamboo", "#e8e2cf") translate([W - ply - 8, L - ply - 8, zf + ply]) difference() { cylinder(d = 12, h = flag); translate([0, 0, -1]) cylinder(d = 7, h = flag + 2); }
piece("flag", "cloth", "#ff7a1a") translate([W - ply - 8, L - ply - 14, zf + ply + flag - 8]) rotate([90, 0, -90]) linear_extrude(2, center = true) polygon([[0, 0], [-240, -80], [0, -160]]);
