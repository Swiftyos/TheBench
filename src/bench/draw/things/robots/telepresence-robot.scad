// Telepresence robot
// also: video call robot, tablet robot, robot on a pole
// Your face is on the screen and you steer it from far away. The battery sits low, so it can't tip over.
place("floor");
high = 1250;      // how high it is
base = 400;       // how wide the base is
body = 96;        // how high the base is
wheel = 120;      // how big the wheels are
screen = 290;     // how wide the screen is
pole = 40;        // how thick the pole is
tip = 10;         // how far the screen leans back, degrees
z0 = 18; zb = z0 + 12; white = "#f4f5f6"; dark = "#26282c"; teal = "#12a59a"; steel = "#c9ccd0"; xw = base/2 - 30; hs = screen*0.7; zh = high - hs*0.62;
module dome(o) rotate_extrude() polygon([[0, -o*2], [base/2 - o, -o*2], [base/2 - o, body*0.45], [base*0.42 - o, body*0.86 - o/2], [base*0.3, body - o], [0, body - o]]);
module slots(z) for (s = [-1, 1]) translate([s*(xw + 1), 0, wheel/2 - z]) rotate([0, 90, 0]) cylinder(d = wheel + 12, h = 40, center = true);
piece("base plate", "plywood", "#d8b27a") translate([0, 0, z0]) difference() { cylinder(d = base - 8, h = 12); slots(z0); }
piece("base cover", "printed plastic", white) translate([0, 0, zb]) difference() { dome(0); dome(3.6); slots(zb); translate([0, -base/2, body*0.3]) cube([47, 60, 22], center = true); }
piece("LED strip", "bought", teal) translate([0, 0, zb + 2]) difference() { cylinder(d = base + 6, h = 10); translate([0, 0, -1]) cylinder(d = base, h = 12); for (s = [-1, 1]) translate([s*base/2, 0, 0]) cube([90, wheel + 16, 60], center = true); }
for (s = [-1, 1]) { turns([s*xw, 0, wheel/2], [1, 0, 0]) translate([s*xw, 0, wheel/2]) rotate([0, 90, 0]) { piece("tyre", "rubber", dark) difference() { cylinder(d = wheel, h = 28, center = true); cylinder(d = wheel - 28, h = 40, center = true); } piece("wheel", "printed plastic", teal) cylinder(d = wheel - 28, h = 24, center = true); }
  piece("gear motor", "bought", steel) translate([s*(xw - 16), 0, wheel/2]) rotate([0, -s*90, 0]) { cylinder(d = 32, h = 72); translate([0, 0, -22]) cylinder(d = 8, h = 24); translate([zb - wheel/2, -16, 0]) cube([wheel/2 - zb, 32, 72]); }
  piece("ball caster", "bought", steel) translate([0, s*(base/2 - 36), 0]) translate([0, 0, 9]) { sphere(d = 18); cylinder(d = 34, h = z0 - 9); } }
piece("pole foot", "wood", "#c08a4e") translate([0, 0, zb]) difference() { cylinder(d = pole + 44, h = body - 3); cylinder(d = pole, h = 300, center = true); }
piece("pole", "aluminium", steel) translate([0, 0, zb]) difference() { cylinder(d = pole, h = zh - zb - 18); translate([0, 0, -1]) cylinder(d = pole - 4, h = high); }
piece("neck", "printed plastic", dark) translate([0, 0, zh - 18]) { translate([0, 0, -30]) cylinder(d = pole - 4, h = 32); cylinder(d = pole + 8, h = 6); for (s = [-1, 1]) translate([s*17, 0, 0]) rotate([90, 0, 90]) linear_extrude(8, center = true) hull() { translate([0, 3]) square([34, 6], center = true); translate([0, 24]) circle(d = 26); } }
opens([0, 0, zh + 6], [1, 0, 0], by = 25) translate([0, 0, zh + 6]) {
  piece("hinge pin", "steel", steel) rotate([0, 90, 0]) cylinder(d = 8, h = 50, center = true);
  piece("tilt arm", "printed plastic", teal) rotate([90, 0, 90]) linear_extrude(24, center = true) hull() { circle(d = 24); translate([-15, 30]) square([6, 60], center = true); }
  rotate([-tip, 0, 0]) translate([0, -26, hs*0.32]) {
    piece("screen case", "printed plastic", white) rotate([90, 0, 0]) difference() { linear_extrude(18, center = true) offset(16) square([screen - 32, hs - 32], center = true); translate([0, 0, 4]) linear_extrude(18, center = true) offset(6) square([screen - 32, hs - 32], center = true); }
    piece("display", "bought", "#10161c") translate([0, -6, 0]) rotate([90, 0, 0]) linear_extrude(6, center = true) offset(6) square([screen - 32, hs - 32], center = true);
    piece("smile", "paper", "#7fe9ff") translate([0, -9, 0]) rotate([90, 0, 0]) linear_extrude(0.6) { for (s = [-1, 1]) translate([s*screen*0.18, hs*0.1]) scale([1, 1.3]) circle(d = hs*0.17); translate([0, hs*0.02]) difference() { circle(d = hs*0.46); circle(d = hs*0.38); translate([-screen/2, -hs*0.07]) square([screen, hs]); } }
    piece("camera", "bought", dark) translate([0, -2, hs/2 + 11]) { cube([44, 16, 22], center = true); translate([0, -7, 0]) rotate([90, 0, 0]) cylinder(d = 14, h = 5); }
    piece("speaker", "bought", dark) translate([-screen*0.3, 0, -hs/2 - 13]) cube([77, 25, 26], center = true); } }
piece("distance sensor", "bought", dark) translate([0, -base/2 + 8, zb + body*0.3]) cube([45, 16, 20], center = true);
piece("battery pack", "bought", dark) translate([0, 108, zb + 32]) cube([150, 90, 64], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -100, zb + 7]) cube([70, 54, 14], center = true);
piece("switch", "bought", "#e8452f") translate([0, base*0.36, zb + body*0.93]) cube([20, 14, 12], center = true);
