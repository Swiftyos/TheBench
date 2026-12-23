// Robot arm
// also: robotic arm, servo arm, desktop robot arm, pick and place arm
// Four servos turn the base, lift the two arms and tip the wrist, and a fifth closes the gripper on what you want to pick up.
place("desk");
base = 170;       // how wide the base is
upper = 160;      // how long the upper arm is
fore = 140;       // how long the forearm is
lean = 14;        // how far the upper arm leans back, degrees
droop = 12;       // how far the forearm points down, degrees
plate = 5;        // how thick the arm plates are
jaw = 62;         // how long the fingers are
h = 64; sz = h + 54; ex = upper*sin(lean); ez = sz + upper*cos(lean); wy = ex - fore*cos(droop); wz = ez - fore*sin(droop);
S = [0, 0, sz]; E = [0, ex, ez]; W = [0, wy, wz];
module bar(a, b, d1, d2, t) rotate([90, 0, 90]) linear_extrude(t, center = true) difference() { hull() { translate([a[1], a[2]]) circle(d = d1); translate([b[1], b[2]]) circle(d = d2); } for (k = [0.36, 0.64]) translate([a[1] + (b[1] - a[1])*k, a[2] + (b[2] - a[2])*k]) circle(d = d2*0.42); }
module at_(p, a) translate(p) rotate([a, 0, 0]) children();
piece("base", "printed plastic", "#2f343b") rotate_extrude() polygon([[50, 3], [base/2, 3], [base/2, 12], [base/2 - 8, 18], [56, 24], [51, h], [0, h], [0, h - 3], [48, h - 3], [52, 22]]);
piece("base plate", "steel", "#6d7278") cylinder(d = base, h = 3);
piece("base ring", "printed plastic", "#ff8a1f") translate([0, 0, h - 14]) rotate_extrude() polygon([[53.2, 0], [59, 0], [59, 6], [52, 6]]);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, 3 + 7]) cube([70, 54, 14], center = true);
piece("servo", "bought", "#17191c") translate([0, 0, h - 23]) cube([40, 20, 40], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([0, base/2 - 3, 7.5]) cube([9, 8, 4], center = true);
turns([0, 0, h], [0, 0, 1], by = 270) {
  piece("turntable", "printed plastic", "#ff8a1f") translate([0, 0, h]) cylinder(d = 98, h = 8);
  for (s = [-1, 1]) piece("shoulder block", "printed plastic", "#2f343b") translate([0, s*16, h + 16]) cube([40, 12, 16], center = true);
  piece("servo", "bought", "#17191c") translate([0, 0, sz - 10]) cube([40, 20, 40], center = true);
  opens(S, [1, 0, 0], by = -35) {
    for (s = [-1, 1]) { piece("upper arm", "printed plastic", "#ff8a1f") translate([s*(20 + plate/2), 0, 0]) bar(S, E, 46, 40, plate); piece("horn", "bought", "#c9ccd0") translate([s*(20 + plate + 1.5), 0, sz]) rotate([0, 90, 0]) cylinder(d = 26, h = 3, center = true); }
    piece("cross bar", "printed plastic", "#2f343b") translate([0, ex*0.5, sz + (ez - sz)*0.5]) rotate([-lean, 0, 0]) cube([40, 16, 26], center = true);
    opens(E, [1, 0, 0], by = 40) {
      piece("servo", "bought", "#17191c") at_(E, -droop + 180) translate([0, 10, 0]) cube([40, 40, 20], center = true);
      for (s = [-1, 1]) piece("horn", "bought", "#c9ccd0") translate([s*(20 + plate + 1.5), ex, ez]) rotate([0, 90, 0]) cylinder(d = 26, h = 3, center = true);
      piece("forearm", "printed plastic", "#ff8a1f") at_(E, droop) translate([0, -fore/2, 0]) difference() { hull() { translate([0, fore/2 - 31, 0]) cube([40, 2, 36], center = true); translate([0, -fore/2 + 33, 0]) cube([40, 2, 26], center = true); } for (y = [-1, 1]) translate([0, y*fore*0.09, 0]) rotate([0, 90, 0]) cylinder(d = 16, h = 60, center = true); }
      piece("servo", "bought", "#17191c") at_(W, droop) translate([0, 12, 0]) cube([40, 40, 20], center = true);
      opens(W, [1, 0, 0], by = 50) at_(W, 24) {
        piece("wrist", "printed plastic", "#2f343b") { for (s = [-1, 1]) hull() { translate([s*(20 + plate/2), 0, 0]) rotate([0, 90, 0]) cylinder(d = 28, h = plate, center = true); translate([s*(20 + plate/2), -24, 0]) cube([plate, 2, 28], center = true); } translate([0, -26, 0]) cube([40 + 2*plate, 6, 28], center = true); }
        piece("servo", "bought", "#17191c") translate([0, -29 - 12, 8]) cube([23, 24, 12], center = true);
        piece("palm", "printed plastic", "#ff8a1f") translate([0, -29 - 14, -1]) cube([48, 28, 6], center = true);
        for (s = [-1, 1]) opens([s*13, -50, -7], [0, 0, 1], by = s*28) piece("finger", "printed plastic", "#2f343b") translate([0, -50, -10]) linear_extrude(6) difference() { union() { translate([s*13, 0]) circle(d = 25); hull() { translate([s*13, 0]) circle(d = 16); translate([s*30, -jaw*0.45]) circle(d = 12); } hull() { translate([s*30, -jaw*0.45]) circle(d = 12); translate([s*9, -jaw]) circle(d = 7); } } translate([s*13, 0]) circle(d = 4); for (a = [0 : 30 : 330]) translate([s*13, 0]) rotate(a + (s > 0 ? 0 : 15)) translate([12.8, 0]) circle(d = 3); }
      }
    }
  }
}
