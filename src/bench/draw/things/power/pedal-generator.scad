// Pedal generator
// also: bicycle generator, bike power, human-powered generator, exercise bike generator, pedal power
// Sit down and pedal. The big wheel drives a small one with a belt, so the generator spins fast enough to light the lamps.
place("floor");
length = 1060;     // how long it is
seat = 780;       // how high the saddle is
wheel = 400;      // how big the big wheel is
crank = 160;      // how long the cranks are
lamps = 3;        // how many lamps there are
bar = 1010;       // how high the handlebar is
b = 69; hb = 44; L = max(length, 580 + wheel/2 + max(wheel/2, crank + 50)); f = -L/2; yb = f + 130; yg = f + 250; ya = yg + wheel/2 + 60; za = max(wheel/2 + 120, crank + 130); xw = -86; zg = 190; ys = -f - 210; side = 150;
for (s = [-1, 1]) piece("long beam", "wood", "#c99a62") translate([s*side, 0, b + hb/2]) cube([b, L, hb], center = true);
for (y = [f + 60, -f - 60]) piece("foot", "wood", "#7a4a2a") translate([0, y, b/2]) cube([560, b, b], center = true);
for (s = [-1, 1]) { piece("bearing post", "wood", "#d8ac74") difference() { translate([s*(side), ya, (za + 60 + b + hb)/2]) cube([hb, b + 30, za + 60 - b - hb], center = true); translate([0, ya, za]) rotate([0, 90, 0]) cylinder(d = 25, h = 900, center = true); } }
piece("seat post", "wood", "#d8ac74") translate([0, ys, (seat - 40 + b)/2 + hb/2]) cube([b, b, seat - 40 - b - hb], center = true);
piece("post cross beam", "wood", "#c99a62") translate([0, ys, b + hb/2]) cube([2*side - b, b, hb], center = true);
for (s = [-1, 1]) piece("seat brace", "wood", "#c99a62") hull() { translate([s*(b/2 + 10), ys, seat*0.62]) cube([20, 44, 60], center = true); translate([s*(side - b/2 + 10), ys, b + hb + 24]) cube([20, 44, 48], center = true); }
piece("saddle", "bought", "#26282c") translate([0, ys, seat - 40]) { cylinder(d = 60, h = 14); hull() { translate([-70, 60, 34]) sphere(d = 60); translate([70, 60, 34]) sphere(d = 60); translate([0, -150, 30]) sphere(d = 44); } translate([0, 0, 10]) cylinder(d = 40, h = 20); }
piece("handlebar post", "wood", "#d8ac74") translate([0, yb, (bar + b + hb)/2]) cube([b, b, bar - b - hb], center = true);
piece("front cross beam", "wood", "#c99a62") translate([0, yb, b + hb/2]) cube([2*side - b, b, hb], center = true);
piece("handlebar", "steel", "#dfe3e6") translate([0, yb, bar + 12.5]) rotate([0, 90, 0]) difference() { cylinder(d = 25, h = 460, center = true); cylinder(d = 22, h = 470, center = true); }
for (s = [-1, 1]) piece("grip", "rubber", "#ff7a3d") translate([s*185, yb, bar + 12.5]) rotate([0, 90, 0]) difference() { cylinder(d = 36, h = 110, center = true); cylinder(d = 25, h = 120, center = true); }
turns([0, ya, za], [1, 0, 0]) { piece("axle", "steel", "#b9bec5") translate([0, ya, za]) rotate([0, 90, 0]) cylinder(d = 25, h = 2*side + 150, center = true);
  piece("big wheel", "plywood", "#ff7a3d") translate([xw, ya, za]) rotate([0, 90, 0]) linear_extrude(18, center = true) difference() { circle(d = wheel, $fn = 60); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.29, 0]) circle(d = wheel*0.2); circle(d = 25); }
  for (s = [-1, 1]) { piece("crank", "steel", "#3a3f47") translate([s*(side + 58), ya, za]) hull() { rotate([0, 90, 0]) cylinder(d = 40, h = 14, center = true); translate([0, s*crank*0.8, s*crank*0.6]) rotate([0, 90, 0]) cylinder(d = 28, h = 14, center = true); }
    piece("pedal", "bought", "#26282c") translate([s*(side + 58), ya + s*crank*0.8, za + s*crank*0.6]) { rotate([0, 90, 0]) cylinder(d = 12, h = 30, center = true); translate([s*62, 0, 0]) cube([96, 78, 24], center = true); translate([s*14, 0, 0]) rotate([0, 90, 0]) cylinder(d = 12, h = 14, center = true); } } }
piece("motor", "bought", "#8a8d90") translate([xw, yg, zg]) rotate([0, 90, 0]) { translate([0, 0, 24]) cylinder(d = 110, h = 130, $fn = 40); translate([0, 0, -14]) cylinder(d = 16, h = 40); }
piece("small wheel", "bought", "#26282c") translate([xw, yg, zg]) rotate([0, 90, 0]) cylinder(d = 56, h = 24, center = true);
piece("motor shelf", "wood", "#c99a62") translate([0, yg, b + hb + 9]) cube([2*side + b, 150, 18], center = true);
piece("motor cradle", "wood", "#7a4a2a") translate([xw + 90, yg, 0]) difference() { translate([0, 0, (b + hb + 18 + zg)/2]) cube([90, 126, zg - b - hb - 18], center = true); translate([0, 0, zg]) rotate([0, 90, 0]) cylinder(d = 110, h = 200, center = true, $fn = 40); }
piece("belt", "rubber", "#26282c") translate([xw, 0, 0]) rotate([90, 0, 90]) linear_extrude(12, center = true) difference() { hull() { translate([ya, za]) circle(d = wheel + 8, $fn = 60); translate([yg, zg]) circle(d = 64); } hull() { translate([ya, za]) circle(d = wheel, $fn = 60); translate([yg, zg]) circle(d = 56); } }
piece("lamp board", "plywood", "#2b3a55") translate([0, yb - b/2 - 6, bar - 130]) cube([lamps*110 + 40, 12, 150], center = true);
for (i = [0 : lamps - 1]) translate([(i - (lamps - 1)/2)*110, yb - b/2 - 12, bar - 130]) rotate([90, 0, 0]) { piece("bulb holder", "bought", "#f5f2ea") cylinder(d = 44, h = 34); piece("light bulb", "bought", "#ffe07a") { translate([0, 0, 34]) cylinder(d1 = 28, d2 = 44, h = 26); translate([0, 0, 76]) sphere(d = 66); } }
holds(90, "a person", "saddle");
