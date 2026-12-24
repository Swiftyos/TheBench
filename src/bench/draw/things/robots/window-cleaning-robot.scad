// Window cleaning robot
// also: glass cleaning robot, window washing robot, robot window cleaner, wall climbing robot
// A fan sucks it onto the glass, and two turning pads walk it to and fro and wipe as they go. A rope holds it if the power goes off.
place("wall");
pad = 170;        // how wide the pads are
high = 74;        // how thick the robot is
lean = 24;        // how far it is tilted, degrees
pane = 700;       // how wide the window is
tall = 800;       // how high the window is
rope = 6;         // how thick the rope is
white = "#f7f5ef"; blue = "#2f8fe0"; dark = "#26282c"; hot = "#ff6a2a"; steel = "#c9ccd0"; gl = 4; w = 44; x = pad/2 + 8; zr = tall*0.42; ph = 10; yf = -gl - 2; top = tall - w - 60;
module shape(o) hull() for (s = [-1, 1]) translate([s*x, 0]) circle(d = pad*0.94 - 2*o);
piece("glass", "glass", "#cfe8f0") translate([-pane/2 + w - 10, -gl, w - 10]) cube([pane - 2*w + 20, gl, tall - 2*w + 20]);
for (s = [-1, 1]) piece("window side", "wood", white) translate([s*(pane - w)/2, 0, tall/2]) difference() { cube([w, 34, tall], center = true); translate([-s*w/2, -gl/2, 0]) cube([20, gl, tall - 2*w + 20], center = true); }
for (s = [-1, 1]) piece("window rail", "wood", white) translate([0, 0, tall/2 + s*(tall - w)/2]) difference() { cube([pane - 2*w, 34, w], center = true); translate([0, -gl/2, -s*w/2]) cube([pane, gl, 20], center = true); }
translate([0, -gl, zr]) rotate([90, 0, 0]) rotate(lean) {
  for (s = [-1, 1]) turns([s*x, 0, 0], [0, 0, 1]) {
    piece("cleaning pad", "cloth", blue) translate([s*x, 0, 0]) difference() { cylinder(d = pad, h = ph); translate([0, 0, -1]) cylinder(d = pad*0.3, h = 30); }
    piece("pad disc", "printed plastic", dark) translate([s*x, 0, ph]) { cylinder(d = pad - 14, h = 5); cylinder(d = 20, h = 13); } }
  piece("bottom plate", "printed plastic", dark) translate([0, 0, ph + 7]) linear_extrude(5) difference() { shape(2); for (s = [-1, 1]) translate([s*x, 0]) circle(d = 27); }
  piece("shell", "printed plastic", white) translate([0, 0, ph + 12]) difference() { hull() { linear_extrude((high - ph)*0.45) shape(0); linear_extrude(high - ph - 12) shape(16); } hull() { translate([0, 0, -1]) linear_extrude((high - ph)*0.45) shape(3); linear_extrude(high - ph - 15) shape(18); } translate([0, 0, high/2]) linear_extrude(99) for (a = [0 : 30 : 150]) rotate(a) square([46, 5], center = true); }
  piece("coloured ring", "printed plastic", hot) translate([0, 0, high]) linear_extrude(4) difference() { circle(d = 68); circle(d = 54); }
  for (s = [-1, 1]) { piece("LED light", "bought", "#8ff3ff") translate([s*(x + 8), 6, high]) cylinder(d = 26, h = 4); piece("gear motor", "bought", steel) translate([s*x, 0, ph + 12]) { translate([0, 0, 10]) cube([64, 22, 19], center = true); translate([0, 0, -8]) cylinder(d = 7, h = 10); } }
  piece("smile", "paper", dark) translate([0, -pad*0.25, high]) linear_extrude(0.6) difference() { circle(d = 54); circle(d = 44); translate([-40, -10]) square(80); }
  piece("fan", "bought", dark) translate([0, 0, high - 14]) cube([40, 40, 10], center = true);
  piece("fan mount", "printed plastic", dark) translate([0, 0, ph + 12]) difference() { translate([-23, -23, 0]) cube([46, 46, high - ph - 22]); translate([-19, -19, -1]) cube([38, 38, 99]); }
  piece("battery pack", "bought", "#ffb21f") translate([0, pad*0.29, ph + 24]) cube([80, 32, 24], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, -pad*0.29, ph + 16]) cube([51, 21, 8], center = true);
  for (s = [-1, 1]) piece("bumper", "rubber", hot) translate([0, 0, ph + 14]) linear_extrude(14) intersection() { difference() { shape(-4); shape(0); } translate([s*(x + pad*0.5), 0]) square([pad*0.8, pad*0.7], center = true); }
}
piece("suction cup", "bought", dark) translate([0, -gl, top]) rotate([90, 0, 0]) { cylinder(d1 = 80, d2 = 40, h = 14); cylinder(d = 22, h = 30); translate([0, 0, 24]) cylinder(d = 34, h = 6); }
piece("safety rope", "rope", hot) for (i = [0 : 7]) hull() for (k = [i, i + 1]) let (t = k/8) translate([-sin(lean)*(pad*0.36)*t + 26*sin(t*180), -gl - 18 - (high*0.35 - 4)*t, top - 11 + (zr + pad*0.36 - top + 11)*t]) sphere(d = rope, $fn = 10);
