// Wagon
// also: pull-along wagon, garden wagon, kids wagon, toy wagon, hand cart
// A box on four wheels with a long handle. The handle turns the front axle, so the wagon follows you round corners.
place("outside");
length = 900;     // how long the box is
width = 450;      // how wide the box is
side = 300;       // how high the sides are
wheel = 240;      // how big the wheels are
handle = 720;     // how long the handle is
ply = 12;         // how thick the floor is
rails = 3;        // how many boards there are up each side
holds(50, "a child", "floor");
R = wheel/2; tw = 42; L = length/2; W = width/2; ax = L - 120; zb = R + 48; zf = zb + 18; xw = W + 36; red = "#d93a2b"; oak = "#d9a566"; dark = "#2b2d30"; steel = "#c9ced3"; p = [0, -ax - 35.5, R + 14]; up = 48;
module turn90() rotate([0, 90, 0]) children();
module wheels(y) { turns([0, y, R], [1, 0, 0]) { for (s = [-1, 1]) translate([s*xw, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - tw/2, 0]) circle(d = tw, $fn = 12); piece("wheel", "bought", "#f7f3e6") difference() { union() { cylinder(d = wheel - 2*tw + 14, h = 20, center = true); cylinder(d = 44, h = 46, center = true); } for (i = [0 : 4]) rotate(i*72) translate([R*0.36, 0, 0]) cylinder(d = R*0.24, h = 60, center = true); cylinder(d = 12, h = 90, center = true); } }
    piece("axle", "steel", steel) translate([0, y, R]) turn90() cylinder(d = 12, h = 2*xw + 66, center = true); }
  piece("axle beam", "wood", "#8a5a34") translate([0, y, (y < 0 ? zb - 37.5 : zf - 50)]) cube([2*xw - 130, 47, y < 0 ? 75 : 100], center = true); }
wheels(-ax); wheels(ax);
piece("turntable", "hardwood", oak) translate([0, -ax, zb]) cylinder(d = 160, h = 18);
piece("floor", "plywood", red) translate([0, 0, zf + ply/2]) cube([width, length, ply], center = true);
for (s = [-1, 1]) { for (i = [0 : rails - 1]) { h = side/rails; z = zf + ply + h*(i + 0.5); piece("side board", "wood", i == 0 ? red : oak) translate([s*(W - 11), 0, z]) cube([22, length, h - 14], center = true);
    piece("end board", "wood", i == 0 ? red : oak) translate([0, s*(L - 11), z]) cube([width - 44, 22, h - 14], center = true); }
  for (y = [-0.9, 0, 0.9]) piece("post", "hardwood", "#8a5a34") translate([s*(W - 37), y*L, zf + ply + side/2]) cube([30, 40, side], center = true);
  for (x = [-0.3, 0.3]) piece("end post", "hardwood", "#8a5a34") translate([x*width, s*(L - 37), zf + ply + side/2]) cube([40, 30, side], center = true); }
piece("handle bracket", "bought", dark) translate([0, -ax - 26, R + 14]) { cube([150, 5, 56], center = true); for (s = [-1, 1]) translate([s*19, -16, 0]) cube([5, 32, 40], center = true); }
opens(p + [0, -10, 0], [1, 0, 0], by = 40) translate(p + [0, -10, 0]) rotate([90 - up, 0, 0]) { piece("handle pin", "bought", steel) turn90() cylinder(d = 10, h = 56, center = true);
  piece("pull bar", "steel", dark) difference() { union() { translate([0, 0, handle/2 - 8]) cylinder(d = 20, h = handle - 60, center = true); turn90() cylinder(d = 30, h = 30, center = true); } turn90() cylinder(d = 10, h = 60, center = true); }
  piece("hand grip", "bought", red) translate([0, 0, handle - 40]) rotate([90, 0, 0]) difference() { hull() { cylinder(d = 26, h = 22, center = true); for (s = [-1, 1]) translate([s*50, 80, 0]) cylinder(d = 26, h = 22, center = true); } hull() { translate([0, 30, 0]) cylinder(d = 8, h = 40, center = true); for (s = [-1, 1]) translate([s*42, 64, 0]) cylinder(d = 8, h = 40, center = true); } } }
