// Flying wing
// also: tailless plane, delta wing plane, RC wing, FPV wing, wing plane
// All wing and no tail. Two flaps along its back edge steer it up, down and sideways, upright tips keep it straight, and a propeller pushes from behind.
place("hand");
span = 920;       // how wide it is, tip to tip
root = 300;       // how deep the wing is in the middle
tipc = 165;       // how deep the wing tips are
sweep = 28;       // how far the wings lean back, degrees
fin = 130;        // how high the upright tips are
prop = 180;       // how wide the propeller is
flap = 46;        // how deep the flaps are
h = span/2; back = h*tan(sweep); te = back + tipc - root; yaw = atan(te/h);
module foil(c) polygon([for (p = [[0, 0], [0.012, 0.025], [0.05, 0.048], [0.15, 0.072], [0.3, 0.078], [0.5, 0.062], [0.75, 0.032], [1, 0.006], [1, -0.004], [0.75, -0.014], [0.5, -0.022], [0.3, -0.026], [0.1, -0.026], [0.02, -0.015]]) p*c]);
module half() hull() { rotate([90, 0, 90]) linear_extrude(1) foil(root); translate([h - 1, back, 0]) rotate([90, 0, 90]) linear_extrude(1) foil(tipc); }
module cutout(g) translate([0, root, 0]) rotate(yaw) translate([h*0.16 + g, -flap + g, -40]) cube([h*0.86 - 2*g, flap + 60, 100]);
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) translate([0, -root*0.6, 60]) {
  piece("wing", "foam", "#25282d") difference() { half(); cutout(0); translate([-1, root - 34, -40]) cube([44, 90, 100]); translate([14, root*0.14, -4]) cube([36, 104, 40]); }
  piece("stripe", "paper", "#ff7a1f") difference() { intersection() { translate([0, 0, 0.8]) half(); translate([h*0.5, 0, 0]) cube([h*0.2, root*3, 60]); } half(); translate([-1, -1, -40]) cube([h*2, root*3, 40.1]); cutout(-1); }
  opens([0, root - flap, 2], [cos(yaw), sin(yaw), 0], by = 25) piece("flap", "foam", "#ff7a1f") intersection() { half(); cutout(1.5); }
  piece("upright tip", "plywood", "#ff7a1f") translate([h, back, 0]) rotate([90, 0, 90]) linear_extrude(3) hull() { translate([14, 0]) circle(r = 14); translate([tipc + 8, -8]) circle(r = 8); translate([tipc*0.72, fin]) circle(r = 12); translate([tipc + 10, fin]) circle(r = 12); }
  piece("servo", "bought", "#8d9298") translate([h*0.3, root*0.62 + te*0.3, 4]) cube([12, 23, 24], center = true);
}
translate([0, -root*0.6, 60]) {
  piece("hatch", "clear plastic", "#3b4652") difference() { hull() { translate([0, root*0.02, 4]) scale([1, 1, 0.8]) sphere(d = 38); translate([0, root*0.34, 14]) scale([1.3, 2.2, 0.62]) sphere(d = 60); translate([0, root*0.72, 10]) sphere(d = 24); } hull() { translate([0, root*0.02 + 3, 3]) scale([1, 1, 0.8]) sphere(d = 32); translate([0, root*0.34, 13]) scale([1.3, 2.2, 0.62]) sphere(d = 54); translate([0, root*0.72, 9]) sphere(d = 18); } for (s = [0, 1]) mirror([s, 0, 0]) half(); translate([-100, -100, -96]) cube([200, 600, 100]); }
  piece("camera", "bought", "#17191c") translate([0, -14, 8]) { cube([24, 20, 22], center = true); translate([0, -10, 0]) rotate([90, 0, 0]) cylinder(d = 15, h = 9); }
  piece("battery pack", "bought", "#ff7a1f") translate([0, root*0.14 + 52, 12]) cube([34, 90, 24], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([32, root*0.14 + 52, 4]) cube([21, 51, 8], center = true);
  piece("motor mount", "plywood", "#d8b27a") translate([0, root - 37, 10]) cube([46, 6, 46], center = true);
  piece("motor", "bought", "#8d9298") translate([0, root - 34, 14]) rotate([-90, 0, 0]) { cylinder(d = 30, h = 24); cylinder(d = 5, h = 46); }
  turns([0, root, 14], [0, 1, 0]) piece("propeller", "printed plastic", "#f7f5ef") translate([0, root + 4, 14]) rotate([-90, 0, 0]) rotate(25) { cylinder(d = 20, h = 10, center = true); for (a = [0, 180], k = [0 : 2]) rotate(a) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, prop/2*[0.05, 0.3, 0.7, 1][j]]) linear_extrude(0.5) rotate([45, 58, 70, 76][j]) scale([1, 0.14]) circle(d = 24*[0.5, 1, 0.8, 0.4][j]); }
}
