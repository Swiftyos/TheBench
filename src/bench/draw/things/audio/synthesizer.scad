// Synthesizer
// also: synth, electronic keyboard, keyboard instrument, music keyboard, piano keyboard
// Each key tells the board which note to make. The knobs and sliders behind the keys bend the sound, and it comes out of the socket at the back.
place("desk");
whites = 15;      // how many white keys there are
key = 22;         // how wide each key is
depth = 246;      // how deep it is
height = 72;      // how high the back is
cheek = 18;       // how thick the wooden ends are
knobs = 6;        // how many knobs there are in a row
W = whites*key + 3; d = max(depth, 228); h = max(height, 64); f = -d/2; kl = 122; yp = f + 12 + kl; zp = 48; a = atan((h - zp)/(d/2 - yp)); run = (W - 128)/knobs; c = ["#ff7a3d", "#ffc53d", "#58b0a6", "#f5f2ea"];
function black(i) = i % 7 != 2 && i % 7 != 6; function x(i) = (i - (whites - 1)/2)*key;
module panel(x, v) translate([x, yp + (d/2 - yp)*v, zp + (h - zp)*v]) rotate([a, 0, 0]) children();
module shell(o) polygon([[yp + o, 6 - o], [yp + o, zp - o], [d/2 - o, h - o], [d/2 - o, 6 - o]]);
for (s = [-1, 1]) piece("end", "wood", "#a8703a") translate([s*(W + cheek)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(cheek, center = true) polygon([[f, 0], [f, 40], [f + 12, 50], [yp, 56], [d/2, h + 8], [d/2, 0]]);
piece("base", "plywood", "#c99a62") translate([0, 0, 3]) cube([W, d, 6], center = true);
piece("key bed", "wood", "#c99a62") translate([0, f + 10 + kl/2, 15]) cube([W, kl, 18], center = true);
for (i = [0 : whites - 1]) piece("white key", "printed plastic", "#fbf8f0") difference() { translate([x(i) - key/2 + 0.5, f + 10, 24]) cube([key - 1, kl, 15]); if (i < whites - 1 && black(i)) translate([x(i) + key/2 - 6.6, f + 52, 0]) cube([20, 200, 90]); if (i > 0 && black(i - 1)) translate([x(i) - key/2 - 13.4, f + 52, 0]) cube([20, 200, 90]); }
for (i = [0 : whites - 2]) if (black(i)) piece("black key", "printed plastic", "#26282c") translate([x(i) + key/2, 0, 24]) hull() { translate([-5.6, f + 53, 0]) cube([11.2, kl - 43, 18]); translate([-4.4, f + 58, 0]) cube([8.8, kl - 48, 25]); }
piece("panel", "aluminium", "#2b3a55") rotate([90, 0, 90]) linear_extrude(W, center = true) difference() { shell(0); shell(2); }
for (r = [0, 1], i = [0 : knobs - 1]) piece("knob", "bought", c[(i + 2*r) % 4]) panel(-W/2 + 112 + (i + 0.5)*run, 0.27 + r*0.46) { difference() { union() { cylinder(d = 19, h = 3); cylinder(d = 15, h = 14); } translate([0, 4, 14]) cube([2, 7, 2.4], center = true); } translate([0, 0, -3]) cylinder(d = 6, h = 4); translate([0, 0, -11]) cylinder(d = 16, h = 9); }
for (i = [0 : 3]) piece("slider", "bought", "#ff7a3d") panel(-W/2 + 26 + i*24, 0.5) { translate([-1.5, -27, -10]) cube([3, 54, 10.8]); translate([0, [-14, 8, -4, 16][i], 6]) difference() { cube([14, 11, 11], center = true); translate([0, 0, 5.5]) cube([20, 1.6, 2.4], center = true); } }
piece("microcontroller board", "bought", "#1f6f4a") translate([-W*0.24, d/2 - 38, 13]) cube([70, 54, 14], center = true);
piece("sound board", "bought", "#7a2d8f") translate([W*0.08, d/2 - 38, 11]) cube([60, 40, 10], center = true);
for (i = [0, 1]) piece("audio jack", "bought", "#dfe3e6") translate([W*0.3 + i*26, d/2, 30]) rotate([-90, 0, 0]) { cylinder(d = 14, h = 4); translate([0, 0, -20]) cylinder(d = 11, h = 20); }
piece("USB socket", "bought", "#8a8d90") translate([-W*0.24, d/2 - 4, 30]) cube([9, 10, 6], center = true);
