// Humanoid robot
// also: human robot, android robot, walking humanoid, desktop humanoid, robot person
// A smooth little robot with a servo at every joint, so it can stand up, wave and walk. A camera looks out through the dark visor.
place("desk");
height = 620;     // how high it stands
broad = 200;      // how far apart the shoulders are
stance = 92;      // how far apart the legs are
lift = 140;       // how far the raised arm is lifted, degrees
bend = 42;        // how far the elbows bend, degrees
foot = 140;       // how long the feet are
u = height/620; sx = broad/2; lx = stance/2; white = "#f4f5f6"; dark = "#24272c"; blue = "#2f8fff"; zs = 488*u;
module egg(p, d) translate(p*u) scale(d*u/10) sphere(d = 10);
module cap(a, b, c, d) hull() { translate(a*u) sphere(d = c*u); translate(b*u) sphere(d = d*u); }
module chest(o) hull() { egg([0, 0, 376], [112 - o, 80 - o, 40 - o]); egg([0, -2, 460], [168 - o, 104 - o, 90 - o]); egg([0, 0, 500], [130 - o, 80 - o, 40 - o]); }
module joint(w, d) piece("servo", "bought", dark) rotate([0, 90, 0]) cylinder(d = d*u, h = w*u, center = true);
piece("hips", "printed plastic", white) difference() { hull() { egg([0, 0, 318], [150, 88, 52]); egg([0, 0, 332], [110, 78, 36]); } for (s = [-1, 1]) translate([s*lx, 0, 300*u]) sphere(d = 66*u); }
turns([0, 0, 340*u], [0, 0, 1]) {
  piece("waist", "printed plastic", dark) translate([0, 0, 340*u]) cylinder(d = 66*u, h = 26*u);
  piece("body", "printed plastic", white) difference() { chest(0); chest(6); for (s = [-1, 1]) translate([s*sx, 0, zs]) sphere(d = 60*u); translate([0, -90*u, 455*u]) rotate([90, 0, 0]) cylinder(d = 50*u, h = 120*u, center = true); }
  piece("LED ring", "bought", blue) translate([0, -46*u, 455*u]) rotate([90, 0, 0]) difference() { cylinder(d = 49*u, h = 9*u); translate([0, 0, 4*u]) cylinder(d = 36*u, h = 9*u); }
  piece("microcontroller board", "bought", "#1f7a55") translate([0, 8*u, 446*u]) cube([54, 14, 70], center = true);
  piece("battery pack", "bought", "#ffb21f") translate([0, 27*u, 446*u]) cube([64, 22, 50]*u, center = true);
  piece("speaker", "bought", dark) translate([0, -26*u, 400*u]) rotate([90, 0, 0]) cylinder(d = 30*u, h = 12*u);
  turns([0, 0, 520*u], [0, 0, 1]) {
    piece("neck", "printed plastic", dark) translate([0, 0, 512*u]) cylinder(d = 38*u, h = 34*u);
    piece("head", "printed plastic", white) difference() { egg([0, 0, 580], [82, 96, 98]); egg([0, 0, 580], [76, 90, 92]); translate([0, -60*u, 584*u]) rotate([90, 0, 0]) scale([1, 0.62, 1]) cylinder(d = 70*u, h = 80*u, center = true); }
    piece("visor", "printed plastic", "#101215") intersection() { difference() { egg([0, 0, 580], [82, 96, 98]); egg([0, 0, 580], [74, 88, 90]); } translate([0, -60*u, 584*u]) rotate([90, 0, 0]) scale([1, 0.62, 1]) cylinder(d = 69*u, h = 80*u, center = true); }
    for (s = [-1, 1]) { piece("LED", "bought", blue) translate([s*15*u, -47.4*u, 588*u]) rotate([90, 0, 0]) cylinder(d = 11*u, h = 3*u, center = true); piece("ear", "printed plastic", blue) translate([s*42*u, 0, 580*u]) rotate([0, 90, 0]) cylinder(d = 26*u, h = 7*u, center = true); }
    piece("camera", "bought", dark) translate([0, -30*u, 604*u]) cube([25, 16, 14]*u, center = true); } 
  for (s = [-1, 1]) translate([s*sx, 0, zs]) opens([0, 0, 0], [1, 0, 0], by = 40) { piece("shoulder servo", "bought", dark) sphere(d = 50*u);
    rotate([s < 0 ? lift : 12, 0, 0]) rotate([0, s*-9, 0]) { piece("upper arm", "printed plastic", white) cap([s*6, 0, -28], [s*6, 0, -84], 48, 40);
      translate([s*6*u, 0, -112*u]) { joint(40, 36); opens([0, 0, 0], [1, 0, 0], by = 30) rotate([bend, 0, 0]) { piece("lower arm", "printed plastic", white) cap([0, 0, -30], [0, 0, -88], 42, 32); piece("wrist", "printed plastic", blue) translate([0, 0, -112*u]) cylinder(d = 24*u, h = 14*u);
        piece("hand", "printed plastic", dark) translate([0, 0, -112*u]) { cap([0, 0, -8], [0, 0, -26], 26, 24); for (k = [-1 : 1]) cap([k*9, 0, -32], [k*11, -3, -58], 10, 8); cap([-s*12, -4, -10], [-s*24, -10, -32], 11, 8); } } } } }
}
for (s = [-1, 1]) translate([s*lx, 0, 0]) opens([0, 0, 300*u], [1, 0, 0], by = 25) { piece("hip servo", "bought", dark) translate([0, 0, 300*u]) sphere(d = 60*u);
  piece("upper leg", "printed plastic", white) cap([0, 0, 266], [0, 0, 196], 68, 58);
  opens([0, 0, 166*u], [1, 0, 0], by = -30) { translate([0, 0, 166*u]) joint(52, 46); piece("lower leg", "printed plastic", white) cap([0, 2, 132], [0, 4, 66], 56, 42);
    translate([0, 0, 42*u]) joint(46, 34);
    piece("foot", "printed plastic", white) difference() { hull() { for (p = [[0.36, 46], [-0.42, 54]]) translate([0, p[0]*foot, 6*u]) { cylinder(d = p[1]*u, h = 10*u); translate([0, p[0] > 0 ? 0 : 12*u, 10*u]) cylinder(d = p[1]*0.7*u, h = 16*u); } } translate([0, 0, 42*u]) rotate([0, 90, 0]) cylinder(d = 36*u, h = 99, center = true); }
    piece("sole", "rubber", dark) hull() for (p = [[0.36, 46], [-0.42, 54]]) translate([0, p[0]*foot, 0]) cylinder(d = p[1]*u - 4, h = 6*u); } }
