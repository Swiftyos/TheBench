// Two-wheeled balancing robot
// also: self-balancing robot, balancing bot, balance robot, inverted pendulum robot
// It stands on two wheels the way you balance a broom on your palm: a tilt sensor feels it lean, and the motors roll the wheels back under it.
place("floor");
width = 130;      // how wide the body is
depth = 78;       // how deep the body is
height = 310;     // how high it is
wheel = 94;       // how big the wheels are across
tyre = 26;        // how wide the wheels are
deck = 6;         // how thick the decks are
bump = 7;         // how far the bump bars are off the floor
axle = wheel/2; low = axle + 17; face = height*0.24; top = height - face; mid = (low + top)/2 - 6;
module plate(w, d, h, r) linear_extrude(h) offset(r) square([w - 2*r, d - 2*r], center = true);
module shell(o) translate([0, 0, face/2]) rotate([90, 0, 0]) linear_extrude(depth - 2*o, center = true) offset(18 - o) square([width - 36, face - 36], center = true);
for (z = [low, mid, top - deck]) piece("deck", "plywood", "#e8c48d") translate([0, 0, z]) plate(width, depth, deck, 10);
for (x = [-1, 1], y = [-1, 1]) piece("rod", "aluminium", "#b9bdc2") translate([x*(width/2 - 8), y*(depth/2 - 8), low]) cylinder(d = 8, h = top - low);
piece("motor cradle", "printed plastic", "#ff7a2f") difference() { translate([0, 0, low - 11]) cube([width - 24, 36, 22], center = true); translate([0, 0, axle]) rotate([0, 90, 0]) cylinder(d = 34, h = width, center = true); }
for (s = [-1, 1]) {
  piece("gear motor", "bought", "#8d9298") translate([s*(width/2 - 29), 0, axle]) rotate([0, 90, 0]) { cylinder(d = 34, h = 54, center = true); translate([0, 0, s*37]) cylinder(d = 6, h = 24, center = true); }
  turns([s*width/2, 0, axle], [1, 0, 0]) translate([s*(width/2 + 4 + tyre/2), 0, axle]) rotate([0, 90, 0]) {
    piece("wheel", "printed plastic", "#ff7a2f") difference() { cylinder(d = wheel - 16, h = tyre - 4, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.255, 0, 0]) cylinder(d = wheel*0.17, h = tyre, center = true); }
    piece("tyre", "rubber", "#23262a") rotate_extrude() translate([wheel/2 - 8, -tyre/2]) polygon([[0, 0], [5, 0], [8, 4], [8, tyre - 4], [5, tyre], [0, tyre]]);
  }
  piece("bump bar", "printed plastic", "#ff7a2f") {
    translate([0, s*(depth/2 - 9), low - 2]) cube([76, 18, 4], center = true);
    for (x = [-33, 33]) hull() { translate([x, s*(depth/2 - 4), low - 2]) cube([9, 8, 4], center = true); translate([x, s*(depth/2 + 34), bump + 5]) sphere(d = 9); }
    translate([0, s*(depth/2 + 34), bump + 5]) rotate([0, 90, 0]) cylinder(d = 10, h = 76, center = true);
  }
}
piece("microcontroller board", "bought", "#1c5d99") translate([0, 0, low + deck + 7]) cube([70, 54, 14], center = true);
piece("motor driver", "bought", "#b5302b") translate([0, 0, mid - 7]) cube([26, 24, 14], center = true);
piece("battery box", "bought", "#26282c") translate([0, 0, mid + deck + 8]) cube([62, 58, 16], center = true);
translate([0, 0, top]) {
  piece("head", "printed plastic", "#f4f1e8") difference() { shell(0); translate([0, 0, -5]) shell(3); translate([0, -depth/2, face/2]) cube([width - 38, 12, face - 34], center = true); }
  piece("visor", "printed plastic", "#1d2126") translate([0, -depth/2 + 3, face/2]) cube([width - 34, 3, face - 30], center = true);
  for (s = [-1, 1]) piece("LED", "bought", "#5fe3f0") translate([s*width*0.17, -depth/2 + 1, face*0.54]) rotate([90, 0, 0]) cylinder(d = 13, h = 8, center = true);
  piece("tilt sensor", "bought", "#1f6f4a") translate([0, 6, 2]) cube([21, 16, 4], center = true);
  piece("switch", "bought", "#d13b2e") translate([width*0.2, depth/2, face*0.4]) cube([20, 10, 13], center = true);
}
