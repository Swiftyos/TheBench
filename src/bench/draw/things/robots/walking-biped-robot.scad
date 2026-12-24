// Walking biped robot
// also: two legged robot, walking robot toy, dancing robot, biped robot, little walking robot
// Four small servos are enough to walk: two swing the legs and two tip the big feet. It also dances, and its two round eyes see how far away things are.
place("desk");
body = 86;        // how wide the body is
tall = 84;        // how high the body is
leg = 46;         // how long the legs are
foot = 58;        // how wide the feet are
toe = 96;         // how long the feet are
wall = 2.5;       // how thick the walls are
z1 = 14 + leg; zh = z1 + tall; fx = foot/2 + 5; yellow = "#ffc21f"; dark = "#26282c"; teal = "#1f9aa8"; red = "#e8452f"; d = body*0.86; head = tall*0.56;
module soft(w, l, h, r) hull() for (z = [r*0.5, h - r*0.5]) translate([0, 0, z]) linear_extrude(r*0.01 + 0.5, center = true) offset(r) square([w - 2*r, l - 2*r], center = true);
piece("lower body", "printed plastic", teal) translate([0, 0, z1]) difference() { linear_extrude(tall - head) offset(12) square([body - 24, d - 24], center = true); translate([0, 0, wall]) linear_extrude(tall) offset(12 - wall) square([body - 24, d - 24], center = true); translate([0, d/2, 16]) cube([12, 20, 7], center = true); }
piece("head", "printed plastic", yellow) translate([0, 0, zh - head]) difference() { hull() { linear_extrude(head - 14) offset(12) square([body - 24, d - 24], center = true); linear_extrude(head) offset(6) square([body - 36, d - 36], center = true); } hull() { translate([0, 0, -1]) linear_extrude(head - 14) offset(12 - wall) square([body - 24, d - 24], center = true); linear_extrude(head - wall) offset(4) square([body - 36, d - 36], center = true); } for (s = [-1, 1]) translate([s*body*0.2, 0, head*0.52]) rotate([90, 0, 0]) cylinder(d = body*0.25, h = 90); translate([0, -d/2, head*0.17]) cube([30, 20, 4], center = true); }
for (s = [-1, 1]) { piece("eye ring", "printed plastic", dark) translate([s*body*0.2, -d/2 + 1, zh - head*0.48]) rotate([90, 0, 0]) difference() { cylinder(d = body*0.33, h = 5); translate([0, 0, -1]) cylinder(d = body*0.24, h = 9); }
  piece("ear", "printed plastic", red) translate([s*(body/2 + 3), 0, zh - head*0.45]) rotate([0, 90, 0]) cylinder(d = 26, h = 6, center = true); }
piece("distance sensor", "bought", "#f7f5ef") translate([0, -d/2 + 14, zh - head*0.48]) { cube([body*0.62, 14, 24], center = true); for (s = [-1, 1]) translate([s*body*0.2, 0, 0]) rotate([90, 0, 0]) cylinder(d = body*0.24 - 1, h = 16); }
piece("pupil", "bought", dark) for (s = [-1, 1]) translate([s*body*0.2, -d/2 - 2, zh - head*0.48]) rotate([90, 0, 0]) cylinder(d = body*0.12, h = 1.5);
piece("antenna", "bought", "#c9ccd0") translate([body*0.22, 6, zh - 1]) cylinder(d = 3, h = 34);
piece("antenna ball", "wood", red) translate([body*0.22, 6, zh + 36]) sphere(d = 14);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 16, z1 + tall - head + 10]) cube([51, 21, 8], center = true);
piece("battery box", "bought", dark) translate([0, 8, z1 + wall + 26]) cube([62, 31, 16], center = true);
piece("buzzer", "bought", dark) translate([0, -d/2 + 10, z1 + tall - head + 12]) cylinder(d = 12, h = 9);
piece("switch", "bought", red) translate([0, d/2 + 1, z1 + 16]) cube([11, 8, 6], center = true);
for (s = [-1, 1]) {
  piece("servo", "bought", "#2f6fb5") translate([s*body*0.22, -4, z1 + wall]) { translate([0, 0, 8]) cube([12, 29, 16], center = true); translate([0, 0, -6]) cylinder(d = 7, h = 8); }
  opens([s*body*0.22, -4, z1], [0, 0, 1], by = s*20) {
    piece("leg", "printed plastic", yellow) translate([s*body*0.22, -4, 14]) difference() { union() { translate([0, 0, leg*0.62]) linear_extrude(leg*0.38 - 2) offset(5) square([24, 28], center = true); for (y = [-1, 1]) translate([0, y*16.5, 0]) rotate([90, 0, 0]) linear_extrude(5, center = true) hull() { translate([0, 4]) circle(d = 20); translate([0, leg*0.66]) square([34, 6], center = true); } } translate([0, 0, leg - 6]) cylinder(d = 7, h = 9); }
    opens([s*body*0.22, -4, 18], [0, 1, 0], by = s*20) {
      piece("servo", "bought", "#2f6fb5") translate([s*body*0.22, -4, 18]) { cube([24, 22, 12], center = true); rotate([90, 0, 0]) cylinder(d = 6, h = 37, center = true); }
      piece("foot", "printed plastic", red) difference() { translate([s*fx, -10, 0]) hull() { linear_extrude(8) offset(16) square([foot - 32, toe - 32], center = true); linear_extrude(12) offset(12) square([foot - 32, toe - 40], center = true); } translate([s*body*0.22, -4, 17]) cube([25, 45, 14.4], center = true); }
    } } }
