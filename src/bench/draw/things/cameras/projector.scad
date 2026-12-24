// Projector
// also: video projector, movie projector, home cinema projector, picture projector
// A bright light shines through a tiny screen and a lens, and the picture lands big on the wall. A fan carries the heat away.
place("desk");
width = 236;      // how wide it is
depth = 190;      // how deep it is
height = 92;      // how high it is
lens = 66;        // how wide the lens tube is
wall = 2.4;       // how thick the walls are
corner = 20;      // how round the corners are
slots = 8;        // how many air slots there are
w = max(width, 210); d = max(depth, 170); h = max(height, 84); f = -d/2; D = min(lens, h - 18); foot = 10; xl = -w/2 + 30 + D/2; zl = foot + h*0.5; z = foot + h; n = 48;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(d/2 - corner)]) circle(r = corner + o, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#f5f2ea") difference() { translate([0, 0, foot]) slab(0, h - 3); translate([0, 0, foot + 3.2]) slab(-wall, h); for (i = [0 : slots - 1]) front(w/2 - 26 - i*10, foot + h*0.5) cube([5, h*0.5, 30], center = true); translate([w/2, 10, foot + h*0.5]) for (i = [-3 : 3]) translate([0, i*9, 0]) cube([20, 4.4, 38], center = true); }
piece("lid", "printed plastic", "#2b3a55") translate([0, 0, z - 3]) slab(0, 3);
piece("lens tube", "bought", "#26282c") front(xl, zl) difference() { union() { translate([0, 0, -60]) cylinder(d = D - 8, h = 62, $fn = n); cylinder(d = D, h = 14, $fn = n); translate([0, 0, 14]) cylinder(d = D - 6, h = 14, $fn = n); } translate([0, 0, 10]) cylinder(d1 = D - 26, d2 = D - 12, h = 19, $fn = n); }
piece("focus ring", "rubber", "#ff7a3d") front(xl, zl) translate([0, 0, 14]) difference() { cylinder(d = D, h = 9, $fn = n); translate([0, 0, -1]) cylinder(d = D - 6, h = 20, $fn = n); for (a = [0 : 15 : 345]) rotate(a) translate([D/2 + 0.6, 0, -1]) cylinder(d = 3, h = 20); }
piece("lens glass", "bought", "#a9d4ff") front(xl, zl) translate([0, 0, 10]) scale([1, 1, 0.4]) intersection() { sphere(d = D - 27, $fn = n); translate([0, 0, 50]) cube(100, center = true); }
piece("display", "bought", "#4f9be0") translate([xl, f + 64, zl]) cube([60, 8, 46], center = true);
piece("LED light", "bought", "#fff3cf") translate([xl, f + 68 + 14, zl]) { cube([50, 28, 40], center = true); }
piece("cooler", "bought", "#c3c8cc") translate([xl, f + 96 + 15, zl]) { translate([0, -12.5, 0]) cube([56, 5, 56], center = true); for (i = [-3 : 3]) translate([i*8, 0, 0]) cube([2, 30, 56], center = true); }
piece("light stand", "printed plastic", "#2b3a55") translate([xl, f + 78, (foot + 3.2 + zl - 28)/2]) difference() { cube([40, 74, zl - 28 - foot - 3.2 + 0.01], center = true); }
piece("light block", "printed plastic", "#2b3a55") translate([xl, f + 74, zl - 24]) cube([40, 28, 8], center = true);
piece("fan", "bought", "#33373d") translate([w/2 - wall - 13, 10, foot + h*0.5]) rotate([0, 90, 0]) difference() { cube([70, 70, 25], center = true); difference() { cylinder(d = 65, h = 40, center = true, $fn = n); cylinder(d = 26, h = 50, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([18, 0, 0]) rotate([35, 0, 0]) cube([36, 3, 18], center = true); } }
piece("computer board", "bought", "#1f6f4a") translate([w*0.12, -d*0.2, foot + 3.2 + 9]) cube([86, 57, 18], center = true);
piece("speaker", "bought", "#4a4f57") translate([w*0.12, d/2 - wall - 13, foot + 3.2 + 20]) cube([77, 25, 35], center = true);
translate([w*0.2, 0, z]) { piece("ring pad", "bought", "#f5f2ea") difference() { union() { cylinder(d = 58, h = 3, $fn = n); for (a = [45 : 90 : 315]) rotate(a) translate([21, 0, -8]) cylinder(d = 6, h = 9); } translate([0, 0, -1]) cylinder(d = 24, h = 9); for (a = [0 : 90 : 270]) rotate(a) translate([0, 19, 1.6]) linear_extrude(4) polygon([[-5, -2.4], [5, -2.4], [0, 4]]); }
  piece("button", "bought", "#ff7a3d") { translate([0, 0, -9]) cylinder(d = 11, h = 10); cylinder(d = 19, h = 4); } }
piece("LED", "bought", "#5ef07a") translate([w*0.2 + 42, 0, z]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
piece("power socket", "bought", "#26282c") translate([-w*0.3, d/2 - 7, foot + 20]) cube([14, 16, 14], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 30), y*(d/2 - 28), 0]) cylinder(d1 = 18, d2 = 22, h = foot);
