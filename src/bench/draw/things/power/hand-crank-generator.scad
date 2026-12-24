// Hand crank generator
// also: crank charger, hand generator, crank dynamo, emergency charger, wind-up charger
// Turn the handle and the big wheel spins the small one ten times as fast. That turns the motor backwards, and it makes enough power for a lamp or a phone.
place("desk");
length = 250;     // how long the base is
big = 116;        // how big the big wheel is
crank = 78;       // how long the handle arm is
board = 12;       // how thick the wood is
gap = 44;         // how far apart the two sides are
teeth = 30;       // how many teeth the big wheel has
small = 24; L = max(length, big + 100); wd = gap + 2*board; zc = board + crank + 18 - 40; za = max(zc, board + big/2 + 14); xc = -L/2 + big/2 + 26; xm = xc + big/2 + small/2; bw = 130; n = 60;
module gear(d, t, h, m) linear_extrude(h, center = true) union() { circle(d = d - 5, $fn = n); for (i = [0 : t - 1]) rotate(i*360/t + m) translate([d/2 - 1.4, 0]) square([5.6, PI*d/t*0.46], center = true); }
module lying(x, y, z) translate([x, y, z]) rotate([90, 0, 0]) children();
piece("base", "plywood", "#2b3a55") translate([0, 0, board/2]) cube([L, bw, board], center = true);
for (s = [-1, 1]) piece("side", "plywood", "#d8ac74") lying(0, s*(gap + board)/2 + 10, 0) linear_extrude(board, center = true) difference() { hull() { translate([xc - 34, board]) square([xm - xc + 62, 1]); translate([xc, za]) circle(d = 50); translate([xm, za]) circle(d = 54); } translate([xc, za]) circle(d = 8); translate([xm, za]) circle(d = s > 0 ? 36 : 6); }
turns([xc, 0, za], [0, 1, 0]) { piece("big wheel", "printed plastic", "#ff7a3d") lying(xc, 10, za) difference() { gear(big, teeth, 14, 0); for (a = [0 : 60 : 300]) rotate(a) translate([big*0.28, 0, 0]) cylinder(d = big*0.2, h = 40, center = true); cylinder(d = 8, h = 40, center = true); }
  piece("axle", "steel", "#c3c8cc") lying(xc, 10, za) translate([0, 0, -gap/2 - board - 6]) cylinder(d = 8, h = gap + 2*board + 26);
  piece("crank arm", "aluminium", "#8a8d90") lying(xc, 10 - gap/2 - board - 11, za) linear_extrude(6, center = true) difference() { hull() { circle(d = 26); translate([crank*0.72, crank*0.7]) circle(d = 20); } circle(d = 8); }
  piece("handle", "wood", "#e4372e") lying(xc + crank*0.72, 10 - gap/2 - board - 14, za + crank*0.7) { cylinder(d1 = 22, d2 = 28, h = 48); translate([0, 0, 48]) sphere(d = 28); translate([0, 0, -6]) cylinder(d = 8, h = 8); } }
piece("small wheel", "printed plastic", "#ffc53d") lying(xm, 10, za) difference() { gear(small + 3, 8, 14, 22.5); cylinder(d = 5, h = 40, center = true); }
piece("motor", "bought", "#8a8d90") lying(xm, 10 + 8, za) { translate([0, 0, -57]) cylinder(d = 36, h = 50); translate([0, 0, -8]) cylinder(d = 5, h = 24); }
translate([L/2 - 38, 0, board]) { piece("lamp box", "printed plastic", "#f5f2ea") difference() { translate([0, 0, 26]) cube([62, 92, 52], center = true); translate([0, 0, 23]) cube([57, 87, 51], center = true); }
  piece("bulb holder", "bought", "#26282c") translate([0, -20, 52]) { cylinder(d = 36, h = 18); translate([0, 0, -14]) cylinder(d = 12, h = 15); }
  piece("light bulb", "bought", "#ffe07a") translate([0, -20, 70]) { cylinder(d1 = 24, d2 = 38, h = 22); translate([0, 0, 38]) sphere(d = 54); }
  piece("USB socket", "bought", "#4f9be0") translate([0, 26, 52]) difference() { translate([0, 0, -4]) cube([24, 13, 12], center = true); translate([0, 0, 1]) cube([18, 7, 8], center = true); }
  piece("LED", "bought", "#ff4a3d") translate([20, 26, 52]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
  piece("charger board", "bought", "#1f6f4a") translate([0, 16, 6]) cube([50, 50, 12], center = true); }
