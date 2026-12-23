// Fish robot
// also: robot fish, swimming robot, robotic koi, robot shark
// It swims like a real fish: servos bend the tail from side to side, and two small fins steer it up and down. The front half is a sealed body with the battery and the board inside.
place("water");
length = 380;     // how long it is
tall = 130;       // how tall the body is
thick = 84;       // how thick the body is
fin = 130;        // how high the tail fin is
sway = 14;        // how far the tail bends, degrees
eye = 28;         // how wide the eyes are
L = length; P = [[0, 0.2], [0.04, 0.45], [0.12, 0.72], [0.24, 0.93], [0.36, 1], [0.5, 0.92], [0.56, 0.84], [0.72, 0.58], [0.78, 0.48], [0.95, 0.2]]; hot = "#ff6a2a"; white = "#f7f5ef"; dark = "#22262b"; zs = -tall*0.24; yf = L*0.28;
module slice(k, o, h) translate([0, P[k][0]*L, 0]) rotate([-90, 0, 0]) linear_extrude(h) scale([(thick*P[k][1] - 2*o)/100, (tall*P[k][1] - 2*o)/100]) circle(d = 100);
module part(a, b, o) for (k = [a : b - 1]) hull() { slice(k, o, 0.5); slice(k + 1, o, 0.5); }
module motor() { piece("servo", "bought", "#2f7fc4") translate([0, -5.5, 0]) { cube([12, 23, 29], center = true); translate([0, 5.5, 0]) cylinder(d = 8, h = 37, center = true); } }
module arms() for (k = [-1, 1]) piece("joint arm", "printed plastic", dark) translate([0, 0, k*17.5]) linear_extrude(4, center = true) hull() { circle(d = 16); translate([0, L*0.03 + 1]) square([26, 3], center = true); }
translate([0, -L*0.45, tall/2]) {
  piece("front body", "printed plastic", hot) difference() { part(0, 5, 0); part(0, 5, 3); }
  piece("bulkhead", "printed plastic", dark) translate([0, -3, 0]) slice(5, 3, 3);
  piece("shelf", "printed plastic", dark) intersection() { part(1, 5, 3); translate([0, L*0.25, zs]) cube([400, L*0.44, 3], center = true); }
  piece("battery pack", "bought", "#ffb21f") translate([0, L*0.4, zs + 21]) cube([thick*0.45, L*0.13, 39], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, L*0.16, zs + 5.5]) cube([21, 51, 8], center = true);
  piece("servo", "bought", "#2f7fc4") translate([0, yf, zs + 21.5]) cube([40, 20, 40], center = true);
  for (s = [-1, 1]) { opens([0, yf, zs + 12], [1, 0, 0], by = 25) { piece("fin shaft", "steel", "#c9ccd0") translate([s*18, yf, zs + 12]) rotate([0, s*90, 0]) cylinder(d = 6, h = thick*0.5); piece("side fin", "printed plastic", white) translate([s*(thick*0.47 + 3), yf, zs + 12]) linear_extrude(8, center = true) scale([s, 1]) polygon([[0, -12], [thick*0.7, 14], [thick*0.82, 40], [thick*0.5, 42], [0, 16]]); }
    piece("eye", "bought", white) translate([s*thick*0.3, L*0.11, tall*0.1]) sphere(d = eye); piece("pupil", "bought", dark) translate([s*(thick*0.3 + eye*0.36), L*0.11 - eye*0.12, tall*0.1]) sphere(d = eye*0.52); }
  piece("camera", "bought", dark) translate([0, 6, 0]) rotate([90, 0, 0]) cylinder(d = 15, h = 14, center = true);
  piece("back fin", "printed plastic", white) rotate([90, 0, 90]) linear_extrude(4, center = true) polygon([[L*0.16, tall*0.38], [L*0.25, tall*0.72], [L*0.31, tall*0.6], [L*0.37, tall*0.68], [L*0.42, tall*0.56], [L*0.48, tall*0.6], [L*0.48, tall*0.42]]);
  piece("switch", "bought", dark) translate([0, L*0.13, tall*0.37]) cube([12, 18, 10], center = true);
  piece("patch", "paper", white) intersection() { difference() { part(2, 5, -0.6); part(2, 5, 0); } translate([0, L*0.3, tall*0.34]) scale([1, 1.5, 1]) sphere(d = tall*0.62); }
  translate([0, L*0.53, 0]) { motor(); opens([0, 0, 0], [0, 0, 1], by = 15) rotate(sway) { arms(); translate([0, -L*0.53, 0]) { piece("middle body", "printed plastic", white) part(6, 7, 0);
    translate([0, L*0.75, 0]) { motor(); opens([0, 0, 0], [0, 0, 1], by = 15) rotate(sway) { arms(); translate([0, -L*0.75, 0]) { piece("tail", "printed plastic", hot) part(8, 9, 0);
      piece("tail fin", "rubber", white) translate([0, L*0.91, 0]) rotate([90, 0, 90]) linear_extrude(4, center = true) polygon([[0, 9], [L*0.12, fin*0.46], [L*0.19, fin*0.5], [L*0.13, 0], [L*0.19, -fin*0.5], [L*0.12, -fin*0.46], [0, -9]]); } } }
  } } }
}
