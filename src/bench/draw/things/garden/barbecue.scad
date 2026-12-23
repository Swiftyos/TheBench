// Barbecue
// also: bbq, grill, barrel grill, drum barbecue, charcoal grill
// An oil drum cut in half along its length. Charcoal burns in the lower half, food cooks on the grate above it, and the lid keeps the heat in.
place("outside");
length = 860;     // how long the drum is
drum = 560;       // how wide the drum is
grate = 880;      // how high the cooking grate is
wheel = 200;      // how big the wheels are
open = 62;        // how far open the lid stands, degrees
sheet = 2;        // how thick the drum's steel is
holds(15, "food", "cooking grate");
R = drum/2; L = length/2; zc = grate; black = "#2b2d30"; red = "#c0392b"; steel = "#c9ced3"; lx = L - 90; ly = R*0.78; tube = 30; zt = zc - 130;
module turn90() rotate([0, 90, 0]) children();
module half(up) difference() { turn90() cylinder(r = R, h = length, center = true, $fn = 48); turn90() cylinder(r = R - sheet, h = length - 2*sheet, center = true, $fn = 48); translate([0, 0, up*-(R + 5)]) cube([length + 9, drum + 9, 2*R + 10 + 1], center = true); }
module post(p, l) translate(p) difference() { cube([tube, tube, l]); translate([2, 2, -1]) cube([tube - 4, tube - 4, l + 2]); }
piece("lower half of an oil drum", "bought", red) translate([0, 0, zc]) half(-1);
piece("charcoal grate", "bought", "#55595e") translate([0, 0, zc - R*0.55]) { for (i = [-8 : 8]) translate([i*L*0.108, 0, 0]) cube([6, R*1.62, 6], center = true); for (y = [-1, 1]) translate([0, y*R*0.6, -5]) cube([length - 20, 8, 5], center = true); }
piece("charcoal", "bought", "#3a3431") translate([0, 0, zc - R*0.55 + 24]) for (i = [0 : 9], j = [-1 : 1]) translate([(i - 4.5)*L*0.17 + j*14, j*R*0.36 + (i % 3)*8, (i*j + i) % 3*4]) rotate([i*37, j*50, i*23]) cube([64, 50, 38], center = true);
piece("embers", "bought", "#ff6a1a") translate([0, 0, zc - R*0.55 + 10]) cube([L*1.5, R*0.95, 14], center = true);
piece("cooking grate", "bought", steel) translate([0, 0, zc + 4]) { for (i = [-15 : 15]) translate([i*L*0.063, 0, 0]) cube([5, drum - 2, 6], center = true); for (y = [-1, 0, 1]) translate([0, y*R*0.7, -5]) cube([length - 60, 8, 5], center = true); }
for (i = [0 : 3]) piece("sausage", "bought", "#9c4a2c") translate([-L*0.55 + i*L*0.2, -R*0.2, zc + 20]) hull() for (y = [-55, 55]) translate([0, y, 0]) sphere(d = 27, $fn = 12);
piece("corn cob", "bought", "#f2c230") translate([L*0.5, -R*0.1, zc + 28]) rotate([90, 0, 60]) cylinder(d1 = 42, d2 = 30, h = 180, center = true, $fn = 12);
opens([0, R, zc], [1, 0, 0], by = open) translate([0, R, zc]) rotate([-open, 0, 0]) translate([0, -R, 0]) { piece("lid half of an oil drum", "bought", red) half(1);
  for (x = [-90, 90]) piece("handle bracket", "steel", steel) translate([x, -R*0.78, R*0.62]) rotate([39, 0, 0]) translate([0, -21, 0]) cube([20, 44, 4], center = true);
  piece("spring handle", "bought", steel) translate([0, -R*0.78, R*0.62]) rotate([39, 0, 0]) translate([0, -58, 0]) turn90() { cylinder(d = 14, h = 250, center = true); for (i = [-11 : 11]) translate([0, 0, i*10]) cylinder(d = 30, h = 5, center = true); }
  piece("thermometer", "bought", steel) translate([-L*0.55, -R*0.64, R*0.768]) rotate([50, 0, 0]) { cylinder(d = 70, h = 18, $fn = 24); translate([0, 0, -80]) cylinder(d = 6, h = 90, $fn = 8); }
  piece("chimney", "steel", black) translate([L*0.68, 0, R*0.93]) difference() { cylinder(d = 76, h = 190, $fn = 24); translate([0, 0, -1]) cylinder(d = 72, h = 200, $fn = 24); translate([-L*0.68, 0, -R*0.93]) turn90() cylinder(r = R, h = length, center = true, $fn = 48); } }
for (x = [-1, 1]) { for (y = [-1, 1]) piece("leg", "steel", black) post([x*lx - 15, y*ly - 15, x > 0 ? wheel/2 - 15 : 0], zt - (x > 0 ? wheel/2 - 15 : 0));
  piece("saddle", "steel", black) translate([x*lx, 0, 0]) rotate([90, 0, 90]) linear_extrude(4, center = true) difference() { translate([-ly - 15, zt - 100]) square([2*ly + 30, 130]); translate([0, zc]) circle(r = R, $fn = 48); }
  piece("low bar", "steel", black) translate([x*lx, 0, 250]) cube([tube, 2*ly - tube, tube], center = true); }
piece("wire shelf", "bought", steel) translate([0, 0, 250 + tube/2 + 6]) { for (i = [-6 : 6]) translate([0, i*(ly - 25)/6, 0]) cube([2*lx + 60, 5, 5], center = true); for (x = [-1, 0, 1]) translate([x*(lx - 8), 0, -4]) cube([6, 2*ly - 50, 4], center = true); }
turns([lx, 0, wheel/2], [0, 1, 0]) { piece("axle", "steel", steel) translate([lx, 0, wheel/2]) rotate([90, 0, 0]) cylinder(d = 12, h = 2*ly + 150, center = true);
  for (y = [-1, 1]) piece("wheel", "bought", black) translate([lx, y*(ly + 46), wheel/2]) rotate([90, 0, 0]) difference() { union() { cylinder(d = wheel, h = 34, center = true, $fn = 32); cylinder(d = 50, h = 44, center = true); } cylinder(d = 12, h = 90, center = true); for (s = [-1, 1]) translate([0, 0, s*16]) difference() { cylinder(d = wheel - 44, h = 14, center = true, $fn = 32); cylinder(d = 60, h = 20, center = true); } } }
