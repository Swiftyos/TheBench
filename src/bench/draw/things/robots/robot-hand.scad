// Robot hand
// also: bionic hand, robotic hand, mechanical hand, servo hand, tendon hand
// Each finger has three bones like yours. A servo in the arm winds in a cord that runs up the front of the finger, so the finger curls, and a springy cord behind opens it again.
place("desk");
palm = 92;        // how wide the palm is
long = 104;       // how high the palm is
finger = 108;     // how long the middle finger is
thick = 19;       // how thick the fingers are
curl = 14;        // how far each joint is bent, degrees
arm = 130;        // how long the arm is
base = 170;       // how wide the base is
b = 12; za = b + arm; zp = za + 16; zk = zp + long; white = "#f4f1ea"; dark = "#26282c"; hot = "#ff6a2a"; pitch = (palm - thick)/3; d2 = thick + 10;
module bone(l, last) { c = thick*0.36; piece("finger bone", "printed plastic", white) { difference() { hull() { translate([0, 0, thick*0.62]) cube([thick, thick*0.9, 1], center = true); translate([0, 0, last ? l - thick*0.4 : l - thick*0.62]) if (last) sphere(d = thick*0.9); else cube([thick*0.96, thick*0.86, 1], center = true); } translate([0, -thick*0.5, l/2]) cube([4, 4, l*2], center = true); } translate([0, 0, 0]) rotate([0, 90, 0]) cylinder(d = thick*0.8, h = c, center = true); translate([0, 0, thick*0.35]) cube([c, thick*0.7, thick*0.7], center = true); if (!last) for (s = [-1, 1]) hull() { translate([s*thick*0.36, 0, l]) rotate([0, 90, 0]) cylinder(d = thick*0.8, h = thick*0.24, center = true); translate([s*thick*0.36, 0, l - thick*0.6]) cube([thick*0.24, thick*0.8, 1], center = true); } }
  piece("joint pin", "steel", hot) rotate([0, 90, 0]) cylinder(d = 4, h = thick*1.06, center = true); piece("finger pad", "rubber", dark) translate([0, -thick*0.45 - 1, l*0.52]) cube([thick*0.7, 2.4, l*0.3], center = true); }
module digit(l) opens([0, 0, 0], [1, 0, 0], by = 60) rotate([curl*0.6, 0, 0]) { bone(l*0.42, false); translate([0, 0, l*0.42]) opens([0, 0, 0], [1, 0, 0], by = 70) rotate([curl, 0, 0]) { bone(l*0.32, false); translate([0, 0, l*0.32]) opens([0, 0, 0], [1, 0, 0], by = 60) rotate([curl, 0, 0]) bone(l*0.3, true); } }
piece("base", "wood", "#8a5a33") linear_extrude(b) offset(20) square([base - 40, base - 40], center = true);
piece("arm", "printed plastic", white) translate([0, 0, b]) difference() { hull() { linear_extrude(1) offset(14) square([palm*0.86, 44], center = true); translate([0, 0, arm - 1]) linear_extrude(1) offset(12) square([palm*0.6, 26], center = true); } hull() { translate([0, 0, -1]) linear_extrude(1) offset(11) square([palm*0.86, 44], center = true); translate([0, 0, arm - 4]) linear_extrude(1) offset(9) square([palm*0.6, 26], center = true); } translate([0, -30, arm*0.4]) cube([palm*0.86, 60, arm*0.62], center = true); cylinder(d = 22, h = 999); }
for (i = [0 : 4]) piece("servo", "bought", "#2f7fc4") translate([(i % 3 - 1)*30*(i < 3 ? 1 : 0.55) + (i > 2 ? 8 : 0), 2, b + (i < 3 ? 15 : 52)]) { cube([23, 24, 29], center = true); translate([0, -12, 6]) rotate([90, 0, 0]) cylinder(d = 14, h = 5); }
piece("servo rack", "printed plastic", hot) translate([0, 2, b + 33.5]) cube([palm*0.86 + 14, 34, 8], center = true);
piece("wrist", "printed plastic", hot) translate([0, 0, za]) linear_extrude(16) offset(10) square([palm*0.56, 20], center = true);
piece("palm", "printed plastic", white) translate([0, 0, zp]) rotate([90, 0, 0]) linear_extrude(d2, center = true) offset(8) polygon([[-palm*0.3, 8], [palm*0.3, 8], [palm/2 - 8, long*0.6], [palm/2 - 8, long - 18], [-palm/2 + 8, long - 18], [-palm/2 + 8, long*0.4]]);
for (i = [0 : 3]) { x = (i - 1.5)*pitch; piece("knuckle", "printed plastic", hot) for (s = [-1, 1]) translate([x + s*thick*0.36, 0, zk - 11]) hull() { translate([0, 0, 11]) rotate([0, 90, 0]) cylinder(d = thick*0.8, h = thick*0.24, center = true); cube([thick*0.24, thick*0.8, 1], center = true); } translate([x, 0, zk]) digit(finger*[0.92, 1, 0.94, 0.76][i]);
  piece("cord", "rope", "#2f7fc4") hull() { translate([x, -d2/2 - 1, zk - 12]) sphere(d = 2.4, $fn = 8); translate([x*0.45, -d2/2 - 1, zp + 6]) sphere(d = 2.4, $fn = 8); } }
translate([-palm/2 + 2, -6, zp + long*0.3]) rotate([10, -52, 0]) { piece("knuckle", "printed plastic", hot) for (s = [-1, 1]) translate([s*thick*0.36, 0, 0]) hull() { translate([0, 0, 13]) rotate([0, 90, 0]) cylinder(d = thick*0.8, h = thick*0.24, center = true); translate([0, 0, -4]) cube([thick*0.24, thick*0.8, 1], center = true); } translate([0, 0, 13]) opens([0, 0, 0], [1, 0, 0], by = 50) rotate([curl, 0, 0]) { bone(finger*0.42, false); translate([0, 0, finger*0.42]) opens([0, 0, 0], [1, 0, 0], by = 50) rotate([curl, 0, 0]) bone(finger*0.34, true); } }
piece("microcontroller board", "bought", "#1f7a55") translate([0, base/2 - 34, b + 7]) cube([70, 50, 14], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([0, base/2 - 6, b + 2]) cube([9, 8, 4], center = true);
