// Animatronic eyes
// also: moving eyes, robot eyes, puppet eyes, mechanical eyes, monster eyes
// Two eyeballs that follow you, with lids that blink. Servos below them push thin rods: two turn the eyes, and the others open and close the lids.
place("desk");
eye = 64;         // how wide the eyeballs are
gap = 28;         // how far apart the eyes are
iris = 34;        // how wide the coloured part is
wide = 30;        // how far the lids are open, degrees
high = 130;       // how high the eyes sit
base = 200;       // how wide the base is
b = 9; r = eye/2; ex = r + gap/2; ze = b + high; yb = r + 40; f = r*sqrt(1 - pow(iris/eye, 2)); green = "#5fae3a"; dark = "#26282c"; hot = "#ff8a1f"; steel = "#c9ccd0"; pine = "#e2c08d"; px = ex + r + 13;
module lid(ri, t, up, a) difference() { union() { sphere(r = ri + t); for (k = [-1, 1]) translate([k*(ri + t/2 - 0.6), 0, 0]) rotate([0, 90, 0]) cylinder(d = 15, h = t + 1, center = true); } sphere(r = ri); rotate([0, 90, 0]) cylinder(d = 4, h = 200, center = true); difference() { rotate([-up*a, 0, 0]) translate([0, 0, -up*100]) cube(200, center = true); rotate([0, 90, 0]) cylinder(d = 15.2, h = 200, center = true); } translate([0, r*0.62 + 100, 0]) cube(200, center = true); }
piece("base", "plywood", pine) linear_extrude(b) offset(20) translate([0, 8]) square([base - 40, 150], center = true);
piece("stand", "plywood", pine) translate([0, yb + 9, b]) rotate([90, 0, 0]) linear_extrude(9) hull() { translate([0, 1]) square([2*px + 5, 2], center = true); translate([0, high]) square([2*px + 5, 50], center = true); }
for (x = [-px, 0, px]) piece("lid bracket", "plywood", dark) translate([x, 0, ze]) rotate([90, 0, 90]) linear_extrude(6, center = true) hull() { circle(d = 16); translate([yb - 1, 0]) square([2, 44], center = true); }
for (s = [-1, 1]) translate([s*ex, 0, ze]) {
  piece("eye arm", "printed plastic", dark) { rotate([-90, 0, 0]) cylinder(d = 12, h = yb); cylinder(d = 14, h = 14, center = true); }
  turns([0, 0, 0], [0, 0, 1]) {
    piece("eyeball", "printed plastic", "#fbfaf5") difference() { sphere(d = eye); sphere(d = eye - 8); translate([0, 50 + r*0.4, 0]) cube(100, center = true); translate([0, -f - 50, 0]) cube(100, center = true); }
    piece("eye pin", "steel", steel) cylinder(d = 4, h = eye - 6, center = true);
    piece("iris", "printed plastic", hot) translate([0, -f, 0]) rotate([90, 0, 0]) { cylinder(d = iris, h = 2); translate([0, 0, -3]) cylinder(d = iris - 9, h = 4); }
    piece("pupil", "printed plastic", "#101215") translate([0, -f - 2, 0]) rotate([90, 0, 0]) cylinder(d = iris*0.48, h = 1);
    piece("glint", "paper", "#ffffff") translate([-iris*0.16, -f - 3, iris*0.16]) rotate([90, 0, 0]) cylinder(d = iris*0.16, h = 0.5);
  }
  opens([0, 0, 0], [1, 0, 0], by = wide) piece("top lid", "printed plastic", green) lid(r + 4.8, 2.6, 1, wide);
  opens([0, 0, 0], [1, 0, 0], by = -wide*0.7) piece("bottom lid", "printed plastic", green) lid(r + 1.6, 2.6, -1, wide*0.8);
  for (k = [-1, 1]) piece("lid pin", "steel", steel) translate([k*(r + (k*s > 0 ? 9 : (gap/2 + 1)/2 + 1)), 0, 0]) rotate([0, 90, 0]) cylinder(d = 4, h = k*s > 0 ? 15 : gap/2 - 3, center = true);
  piece("servo", "bought", "#2f7fc4") translate([-14, r*0.62 + 6, b + 14.5 - ze]) { cube([12, 23, 29], center = true); translate([0, 0, 14]) cylinder(d = 12, h = 5); }
  piece("servo", "bought", "#2f7fc4") translate([14, r*0.62 + 6, b + 14.5 - ze]) { cube([12, 23, 29], center = true); translate([0, 0, 14]) cylinder(d = 12, h = 5); }
  piece("lid rod", "steel", steel) { translate([-14, r*0.62 + 3, b + 33.5 - ze]) cylinder(d = 3, h = ze - b - 33.5 - r*0.62); translate([14, r*0.62 + 6, b + 33.5 - ze]) cylinder(d = 3, h = ze - b - 33.5 + r*0.62); }
}
piece("servo", "bought", "#2f7fc4") translate([0, yb - 12, b + 14.5]) { cube([23, 12, 29], center = true); translate([0, 0, 14]) cylinder(d = 12, h = 5); }
for (s = [-1, 1]) piece("eye rod", "steel", steel) hull() { translate([0, yb - 12, b + 35]) sphere(d = 3); translate([s*(ex - 13), r*0.4, ze - r*0.62]) sphere(d = 3); }
piece("microcontroller board", "bought", "#1f7a55") translate([-base*0.26, -36, b + 7]) cube([70, 54, 14], center = true);
piece("camera", "bought", dark) translate([base*0.24, -50, b + 12]) { cube([25, 9, 24], center = true); rotate([90, 0, 0]) cylinder(d = 12, h = 9); }
piece("USB socket", "bought", steel) translate([-base*0.26, -64, b + 2]) cube([9, 8, 4], center = true);
