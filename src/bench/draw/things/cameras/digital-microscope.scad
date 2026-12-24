// Digital microscope
// also: USB microscope, screen microscope, camera microscope, video microscope, inspection camera
// Put a leaf or a circuit board on the plate and turn the knob until it's sharp. The camera shows it huge on the screen above.
place("desk");
width = 178;      // how wide the foot is
depth = 200;      // how deep the foot is
height = 300;     // how high the pole is
screen = 176;     // how wide the screen is
lean = 16;        // how far the screen leans back, degrees
camera = 44;      // how thick the camera is
wall = 2.4;       // how thick the walls are
w = max(width, 150); d = max(depth, 170); H = max(height, 250); sw = max(screen, 130); sh = sw*0.68; foot = 34; yp = d/2 - 30; pole = 25; yc = -14; zc = foot + 104; c = 16; zs = H + foot - 20; D = min(camera, 52); n = 40;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(d/2 - c)]) circle(r = c + o, $fn = 32);
piece("foot", "printed plastic", "#2b3a55") difference() { slab(0, foot); translate([0, 0, -1]) slab(-wall, foot - wall + 1); }
piece("bottom", "printed plastic", "#26282c") slab(-wall - 0.3, 3.2);
piece("plate", "bought", "#f5f2ea") translate([0, yc, foot]) difference() { cylinder(d = 104, h = 5, $fn = 48); for (i = [-2 : 2]) translate([i*14, 0, 5]) cube([0.9, 78, 1.6], center = true); for (i = [-2 : 2]) translate([0, i*14, 5]) cube([78, 0.9, 1.6], center = true); }
piece("leaf", "bought", "#46b857") translate([6, yc, foot + 5]) rotate(35) linear_extrude(1.4) difference() { intersection() { translate([0, -17]) circle(r = 30, $fn = 32); translate([0, 17]) circle(r = 30, $fn = 32); } translate([-30, -0.6]) square([54, 1.2]); }
piece("pole", "aluminium", "#c3c8cc") translate([0, yp, 3.2]) difference() { cylinder(d = pole, h = H + foot - 3.2); translate([0, 0, 4]) cylinder(d = pole - 3, h = H + foot); }
piece("pole collar", "bought", "#ff7a3d") translate([0, yp, foot]) difference() { cylinder(d1 = 44, d2 = 34, h = 14); translate([0, 0, -1]) cylinder(d = pole, h = 30); }
slides([0, 0, 1], by = 40) { piece("camera arm", "printed plastic", "#ff7a3d") translate([0, 0, zc]) difference() { union() { hull() { translate([0, yp, 0]) cylinder(d = 42, h = 34); translate([0, yc + 20, 4]) cylinder(d = 34, h = 26); } translate([0, yc, 0]) cylinder(d = D + 14, h = 34, $fn = n); } translate([0, yp, -1]) cylinder(d = pole, h = 90); translate([0, yc, -1]) cylinder(d = D, h = 90, $fn = n); }
  piece("focus knob", "bought", "#26282c") translate([21, yp, zc + 17]) rotate([0, 90, 0]) { translate([0, 0, -6]) cylinder(d = 8, h = 8); difference() { cylinder(d = 38, h = 18, $fn = n); for (a = [0 : 24 : 336]) rotate(a) translate([19.6, 0, 4]) cylinder(d = 3, h = 30); } }
  piece("camera", "bought", "#33373d") translate([0, yc, zc - 34]) { translate([0, 0, 18]) cylinder(d = D, h = 82, $fn = n); cylinder(d1 = D*0.56, d2 = D, h = 18, $fn = n); translate([0, 0, 100]) cylinder(d1 = D, d2 = D*0.6, h = 12, $fn = n); }
  piece("LED ring", "bought", "#fff3cf") translate([0, yc, zc - 37]) difference() { cylinder(d = D*0.56, h = 3, $fn = n); translate([0, 0, -1]) cylinder(d = D*0.3, h = 9, $fn = n); } }
translate([0, yp - pole/2 - 4, zs]) rotate([-lean, 0, 0]) translate([0, -12, 0]) { piece("screen case", "printed plastic", "#2b3a55") difference() { translate([0, 0, sh/2 - 30]) cube([sw, 24, sh], center = true); translate([0, wall, sh/2 - 30]) cube([sw - 2*wall, 24, sh - 2*wall], center = true); translate([0, -12, sh/2 - 30]) cube([sw - 18, 20, sh - 18], center = true); }
  piece("screen back", "printed plastic", "#26282c") translate([0, 10.4, sh/2 - 30]) cube([sw - 2*wall - 0.4, 3.2, sh - 2*wall - 0.4], center = true);
  piece("display", "bought", "#c8ecc0") translate([0, -5.6, sh/2 - 30]) difference() { cube([sw - 18.4, 8, sh - 18.4], center = true); rotate([90, 0, 0]) translate([0, 0, 2.6]) linear_extrude(4) { for (a = [-60 : 30 : 60]) rotate(a) translate([0, -sh]) square([1.6, 2*sh]); for (q = [0.24, 0.48, 0.72]) difference() { circle(d = sw*q, $fn = n); circle(d = sw*q - 3.2, $fn = n); } } intersection() { translate([0, 0, 0]) cube([1, 1, 1]*0.01); } } }
piece("screen joint", "bought", "#26282c") translate([0, yp, zs]) difference() { union() { cylinder(d = 38, h = 40, center = true); translate([0, -20, 0]) cube([34, 14, 34], center = true); } cylinder(d = pole, h = 90, center = true); }
piece("computer board", "bought", "#1f6f4a") translate([0, 6, 3.2 + 9]) cube([86, 57, 18], center = true);
piece("power button", "bought", "#ff7a3d") translate([w/2 - 26, -d/2, foot*0.52]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 12, h = 10); cylinder(d = 17, h = 3); }
piece("USB socket", "bought", "#8a8d90") translate([-w*0.26, d/2 - 6, 3.2 + 6]) cube([14, 11, 8], center = true);
