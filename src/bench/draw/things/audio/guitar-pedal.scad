// Guitar pedal
// also: effects pedal, fuzz pedal, distortion pedal, stomp box, overdrive
// The guitar plugs into one side and the amplifier into the other. Stamp on the switch and the sound turns rough and loud. The knobs say how much.
place("floor");
width = 74;       // how wide the pedal is
length = 124;     // how long the pedal is
height = 54;      // how high the back is
slope = 16;       // how much lower the front is
wall = 2;         // how thick the metal is
knobs = 3;        // how many knobs there are
w = max(width, knobs*22 + 6, 62); L = max(length, 110); h = max(height, 46); a = atan(slope/L); f = -L/2;
module side(o) polygon([[f + o, o > 0 ? -1 : 0], [-f - o, o > 0 ? -1 : 0], [-f - o, h - o], [f + o, h - slope - o]]);
module top(x, y) translate([x, y, h - slope*(0.5 - y/L)]) rotate([a, 0, 0]) children();
piece("box", "aluminium", "#ff8a3d") difference() { rotate([90, 0, 90]) linear_extrude(w, center = true) side(0); rotate([90, 0, 90]) linear_extrude(w - 2*wall, center = true) side(wall); }
piece("bottom", "aluminium", "#c3c8cc") translate([0, 0, 1]) cube([w - 2*wall, L - 2*wall, 2], center = true);
piece("label", "bought", "#fbf6e6") top(0, -L*0.02) difference() { translate([0, 0, 0.8]) cube([w - 12, 23, 1.6], center = true); translate([0, -7, 0.4]) linear_extrude(3) text("FUZZ", size = 14, halign = "center"); }
for (i = [0 : knobs - 1]) piece("knob", "bought", "#f5f2ea") top((i - (knobs - 1)/2)*(w - 8)/knobs, L*0.32) { translate([0, 0, 0.4]) difference() { union() { cylinder(d = 19, h = 4); cylinder(d = 15, h = 14); } translate([0, 4, 14]) cube([2, 7, 2.4], center = true); } translate([0, 0, -wall - 1]) cylinder(d = 6, h = wall + 2); translate([0, 0, -wall - 9]) cylinder(d = 16, h = 8.6); }
piece("foot switch", "bought", "#dfe3e6") top(0, -L*0.3) { translate([0, 0, -20]) cylinder(d = 17, h = 20 - wall); translate([0, 0, -wall]) cylinder(d = 12, h = wall + 7); cylinder(d = 18, h = 3); translate([0, 0, 7]) cylinder(d = 11, h = 6); }
piece("LED", "bought", "#ff3b3b") top(0, L*0.155) { translate([0, 0, -6]) cylinder(d = 5, h = 7); translate([0, 0, 1]) sphere(d = 5); cylinder(d = 8, h = 1.4); }
for (s = [-1, 1]) piece("audio jack", "bought", "#26282c") translate([s*w/2, L*0.08, h*0.4]) rotate([0, s*90, 0]) { difference() { cylinder(d = 15, h = 5); translate([0, 0, 1]) cylinder(d = 7, h = 9); } translate([0, 0, -wall - 1]) cylinder(d = 10, h = wall + 1); translate([0, 0, -wall - 17]) cylinder(d = 15, h = 17); }
piece("power socket", "bought", "#26282c") translate([-w*0.22, L/2, h*0.6]) rotate([-90, 0, 0]) { difference() { cylinder(d = 14, h = 2.4); translate([0, 0, 0.4]) cylinder(d = 7, h = 3); } translate([0, 0, -wall - 10]) cylinder(d = 11, h = wall + 10); }
piece("amplifier board", "bought", "#1f6f4a") translate([0, -L*0.06, 5.5]) cube([w - 2*wall - 4, 44, 7], center = true);
