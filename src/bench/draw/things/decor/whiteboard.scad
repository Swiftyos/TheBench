// Whiteboard
// also: dry erase board, white board, wall planner, magnetic board
// A smooth white board in a wooden frame. Write on it, wipe it, and hold papers on it with magnets.
place("wall");
width = 800;      // how wide it is
height = 540;     // how high it is
frame = 27;       // how wide the frame is
tray = 60;        // how deep the pen tray is
letters = 40;     // how high the letters are
W = width; H = height; r = frame; f = -11; blue = "#1f5fd0"; q = letters; x0 = -W/2 + r + 34; top = H - r - 34;
piece("backing", "plywood", "#c89f6a") translate([-W/2 + r, -9, r]) cube([W - 2*r, 9, H - 2*r]);
piece("whiteboard sheet", "bought", "#fdfdfd") translate([-W/2 + r, -10, r]) cube([W - 2*r, 1, H - 2*r]);
for (s = [0, 1]) piece(s == 0 ? "bottom rail" : "top rail", "wood", "#d9a566") translate([-W/2, -18, s*(H - r)]) cube([W, 18, r]);
for (s = [-1, 1]) piece("side rail", "wood", "#d9a566") translate([s*(W - r)/2 - r/2, -18, r]) cube([r, 18, H - 2*r]);
piece("pen tray", "wood", "#d9a566") translate([-W*0.32, -18 - tray, 0]) difference() { cube([W*0.64, tray, 18]); translate([10, 10, 8]) cube([W*0.64 - 20, tray - 18, 20]); }
module ink(c) piece("writing", "paper", c) translate([0, -10, 0]) rotate([90, 0, 0]) linear_extrude(0.4) children();
for (i = [0 : 2]) { z = top - q*1.6 - i*q*1.75; ink("#22262c") translate([x0, z]) difference() { square(q*0.95); translate([4, 4]) square(q*0.95 - 8); } ink(blue) translate([x0 + q*1.6, z]) text(["PLAN IT", "DRAW IT", "MAKE IT"][i], size = q*0.95, $fn = 8); if (i < 2) ink("#2f9e4a") for (a = [[4, 18, 16, 4], [16, 4, 42, 40]]) hull() { translate([x0 + a[0]*q/40, z + a[1]*q/40]) circle(d = q*0.15); translate([x0 + a[2]*q/40, z + a[3]*q/40]) circle(d = q*0.15); } }
translate([W*0.27, 0, H*0.62]) { ink("#e4372e") { difference() { circle(r = q*1.55); circle(r = q*1.4); } for (s = [-1, 1]) translate([s*q*0.5, q*0.4]) circle(r = q*0.17); difference() { circle(r = q); circle(r = q*0.85); translate([-2*q, -q*0.3]) square(4*q); } } }
piece("note", "paper", "#ffe45c") translate([W*0.16, -10.5, r + 40]) cube([95, 0.5, 95]);
for (m = [[0.16*W + 47, r + 122, "#e4372e"], [W*0.4, r + 60, "#2f9e4a"], [W*0.4, r + 110, blue]]) piece("round magnet", "bought", m[2]) translate([m[0], -10 - (m[0] < W*0.3 ? 0.5 : 0), m[1]]) rotate([90, 0, 0]) cylinder(d1 = 27, d2 = 23, h = 9);
for (i = [0 : 2]) translate([-W*0.24 + i*24, -18 - tray + 20 + i*11, 8 + 7]) { piece("pen", "bought", "#f4f5f6") rotate([0, 90, 0]) cylinder(d = 14, h = 92); piece("pen cap", "bought", ["#e4372e", blue, "#2f9e4a"][i]) translate([92, 0, 0]) rotate([0, 90, 0]) cylinder(d1 = 15, d2 = 13, h = 36); }
translate([W*0.1, -18 - tray + 14, 8]) { piece("wiper felt", "felt", "#3a3d42") cube([120, 36, 9]); piece("wiper", "wood", "#e4372e") translate([0, 0, 9]) cube([120, 36, 18]); }
