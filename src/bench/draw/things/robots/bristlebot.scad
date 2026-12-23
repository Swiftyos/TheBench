// Bristlebot
// also: brush bot, toothbrush robot, vibrating robot, brush robot, buzzing bug
// A weight that sits off centre on the motor makes the whole brush shake. The bristles all lean a little, so every shake pushes it along.
place("desk");
length = 130;     // how long the brush is
width = 58;       // how wide the brush is
bristle = 24;     // how long the bristles are
back = 14;        // how thick the back of the brush is
eye = 26;         // how big the eyes are
feeler = 70;      // how long the feelers are
zb = bristle + 2; zt = zb + back; pine = "#e2a860"; red = "#e8452f"; dark = "#26282c"; gold = "#ffc93c"; teal = "#1fb5a5"; steel = "#c9ccd0"; ym = length*0.22; zm = zt + 26; n = floor(length/13); m = floor(width/11);
piece("brush", "bought", pine) { translate([0, 0, zb]) linear_extrude(back) offset(14) square([width - 28, length - 28], center = true); for (i = [0 : n - 1], j = [0 : m - 1]) translate([(j - (m - 1)/2)*10, (i - (n - 1)/2)*11.4, zb + 2]) rotate([-14, 0, 0]) translate([0, 0, -bristle - 3]) cylinder(d1 = 6.4, d2 = 4.4, h = bristle + 4, $fn = 8); }
piece("coloured band", "foam", teal) translate([0, 0, zb + back*0.3]) linear_extrude(back*0.4) difference() { offset(16) square([width - 28, length - 28], center = true); offset(14) square([width - 28, length - 28], center = true); }
piece("motor clip", "printed plastic", red) translate([0, ym, zt]) rotate([90, 0, 0]) linear_extrude(24, center = true) difference() { union() { translate([0, 1.5]) square([44, 3], center = true); translate([0, 26]) circle(d = 31); translate([0, 13]) square([31, 26], center = true); } translate([0, 26]) circle(d = 25); }
piece("motor", "bought", steel) translate([0, ym, zm]) rotate([-90, 0, 0]) { cylinder(d = 25, h = 34, center = true); translate([0, 0, 17]) cylinder(d = 10, h = 3); translate([0, 0, 17]) cylinder(d = 4, h = 14); }
turns([0, ym, zm], [0, 1, 0]) { piece("weight", "bought", gold) translate([0, ym + 26, zm]) rotate([90, 0, 0]) linear_extrude(9, center = true) { circle(d = 12); intersection() { circle(d = 34); translate([-20, 0]) square([40, 20]); } } }
piece("battery box", "bought", dark) translate([0, -length*0.12, zt + 8]) cube([31, 58, 16], center = true);
piece("switch", "bought", red) translate([0, -length*0.12 + 18, zt + 19]) cube([12, 16, 6], center = true);
piece("wire", "bought", red) for (s = [0, 1]) hull() { translate([6 - s*12, ym - 17, zm + 4]) sphere(d = 2.4, $fn = 8); translate([6 - s*12, -length*0.12 + 27, zt + 16]) sphere(d = 2.4, $fn = 8); }
piece("head", "foam", teal) translate([0, -length*0.42, zt]) rotate([90, 0, 90]) linear_extrude(width*0.8, center = true) hull() { translate([-8, 0]) square([22, 2]); translate([2, 14]) circle(d = 20); }
for (s = [-1, 1]) { piece("eye", "bought", "#f7f5ef") translate([s*eye*0.54, -length*0.42 - 2, zt + 26 + eye*0.24]) rotate([80, 0, 0]) cylinder(d = eye, h = 8, center = true); piece("pupil", "bought", dark) translate([s*eye*0.54 + 2, -length*0.42 - 7.5, zt + 24 + eye*0.24]) rotate([80, 0, 0]) cylinder(d = eye*0.5, h = 3, center = true);
  piece("feeler", "bought", s > 0 ? red : gold) for (k = [0 : 5]) hull() for (j = [k, k + 1]) translate([s*(width*0.3 + feeler*0.5*sin(j*14)), -length*0.4 - feeler*0.06*j, zt + 18 + feeler*0.86*sin(j*13)]) sphere(d = 6, $fn = 10); }
piece("smile", "paper", dark) translate([0, -length*0.42 - 8.4, zt + 14]) rotate([90, 0, 0]) linear_extrude(1) difference() { circle(d = 20); circle(d = 14); translate([-15, -2]) square(30); }
piece("tail", "leather", red) translate([0, length*0.5 - 6, zt]) linear_extrude(2) polygon([[-8, 0], [8, 0], [14, 34], [0, 24], [-14, 34]]);
