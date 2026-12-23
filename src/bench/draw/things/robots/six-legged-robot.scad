// Six-legged robot
// also: hexapod, hexapod robot, walking robot, insect robot, six legged walker
// Six legs with three servos each. It always keeps three feet on the ground, so it can walk over bumps without falling.
place("floor");
body = 190;       // how wide the body is
stand = 96;       // how high the body stands
hip = 46;         // how long the hip pieces are
thigh = 92;       // how long the upper legs are
up = 38;          // how far up the upper legs point, degrees
foot = 14;        // how wide the feet are
plate = 3;        // how thick the body plates are
gap = 44; zt = stand + gap; zk = stand + gap/2; R = body/2 + 6; kx = R + hip + thigh*cos(up); kz = zk + thigh*sin(up); fx = kx + 34; red = "#ff5a2a"; dark = "#26282c"; blue = "#2f6fb5";
module hex(d) offset(18) circle(d = d - 36, $fn = 6);
for (z = [stand - plate, zt]) piece(z > stand ? "top plate" : "bottom plate", "printed plastic", red) translate([0, 0, z]) linear_extrude(plate) difference() { union() { hex(body); for (i = [0 : 5]) rotate(i*60) hull() { translate([body*0.36, 0]) circle(d = 44); translate([R, 0]) circle(d = 28); } } if (z > stand) for (i = [0 : 5]) rotate(30 + i*60) translate([body*0.31, 0]) circle(d = 20); }
for (i = [0 : 5]) rotate(i*60 + 30) piece("spacer", "aluminium", "#c9ccd0") translate([body*0.42, 0, stand]) cylinder(d = 8, h = gap);
module leg() { translate([R - 17, 0, zk]) piece("servo", "bought", dark) { translate([-9, 0, 0]) cube([30, 20, 36], center = true); translate([17, 0, 0]) cylinder(d = 8, h = gap - 0.4, center = true); }
  opens([R, 0, zk], [0, 0, 1], by = 20) {
    piece("hip bracket", "printed plastic", red) translate([R, 0, zk]) difference() { union() { hull() { cylinder(d = 26, h = 38, center = true); translate([hip - 26, 0, 0]) cube([4, 26, 38], center = true); } } translate([-2, 0, 0]) cube([41, 40, 30], center = true); cylinder(d = 8, h = 60, center = true); }
    piece("servo", "bought", dark) translate([R + hip, 0, zk]) { translate([-6, 0, 0]) cube([32, 24, 30], center = true); rotate([90, 0, 0]) cylinder(d = 8, h = 44, center = true); }
    opens([R + hip, 0, zk], [0, 1, 0], by = 18) {
      for (s = [-1, 1]) piece("upper leg", "printed plastic", red) translate([0, s*17.6, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { hull() { translate([R + hip, zk]) circle(d = 30); translate([kx, kz]) circle(d = 26); } translate([(R + hip + kx)/2, (zk + kz)/2]) circle(d = 13); }
      piece("servo", "bought", dark) translate([kx, 0, kz]) rotate([0, -up, 0]) { translate([-8, 0, 0]) cube([36, 24, 20], center = true); rotate([90, 0, 0]) cylinder(d = 8, h = 48, center = true); }
      opens([kx, 0, kz], [0, 1, 0], by = -18) {
        for (s = [-1, 1]) piece("lower leg side", "printed plastic", dark) translate([0, s*22.4, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) hull() { translate([kx, kz]) circle(d = 24); translate([kx + 14, kz - 40]) circle(d = 16); }
        piece("lower leg", "printed plastic", red) rotate([90, 0, 0]) { linear_extrude(40.4, center = true) hull() { translate([kx + 11.5, kz - 32]) circle(d = 14); translate([kx + 15, kz - 44]) circle(d = 12); } linear_extrude(16, center = true) { hull() { translate([kx + 14, kz - 40]) circle(d = 18); translate([kx + 32, kz*0.42]) circle(d = 16); } hull() { translate([kx + 32, kz*0.42]) circle(d = 16); translate([fx, foot + 6]) circle(d = 9); } } }
        piece("foot", "rubber", "#17181a") translate([fx, 0, foot*0.55]) { sphere(d = foot*1.1); cylinder(d = foot*0.8, h = 14); }
      } } } }
for (i = [0 : 5]) rotate(i*60) leg();
piece("battery pack", "bought", "#ffd23f") translate([0, 0, stand + 15]) cube([90, 56, 30], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 14, zt + plate + 7]) cube([54, 70, 14], center = true);
piece("head", "printed plastic", dark) translate([0, -body*0.36, zt + plate]) difference() { translate([-34, -12, 0]) cube([68, 24, 40]); translate([-30, -8, 6]) cube([60, 30, 28]); for (s = [-1, 1]) translate([s*13, 0, 20]) rotate([90, 0, 0]) cylinder(d = 17, h = 40); }
piece("distance sensor", "bought", blue) translate([0, -body*0.36, zt + plate + 20]) { translate([0, -3, 0]) cube([45, 10, 20], center = true); for (s = [-1, 1]) translate([s*13, -8, 0]) rotate([90, 0, 0]) cylinder(d = 16, h = 10); }
piece("switch", "bought", red) translate([0, body*0.38, zt + plate + 5]) cube([20, 12, 10], center = true);
