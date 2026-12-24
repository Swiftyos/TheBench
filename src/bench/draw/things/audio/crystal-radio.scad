// Crystal radio
// also: crystal set, foxhole radio, radio with no battery, cat's whisker radio
// It plays with no battery: a long wire outside catches the radio waves, the coil and the knob choose the station, and the tiny diode turns it into sound in the earphone.
place("desk");
width = 250;      // how wide the board is
depth = 160;      // how deep the board is
board = 18;       // how thick the board is
coil = 62;        // how thick the coil is
coil_length = 130; // how long the coil is
turns_shown = 26; // how many turns of wire there are
w = max(width, coil_length + 56); d = max(depth, 140); zc = board + coil/2 + 13; yc = d/2 - coil/2 - 10; p = (coil_length - 24)/turns_shown;
piece("board", "wood", "#c99a62") translate([0, 0, board/2]) cube([w, d, board], center = true);
for (s = [-1, 1]) piece("coil holder", "wood", "#7a4a2a") translate([s*(coil_length/2 + 9), yc, 0]) difference() { translate([0, 0, board + (coil/2 + 13)/2]) cube([18, coil + 14, coil/2 + 13], center = true); translate([0, 0, zc]) rotate([0, 90, 0]) cylinder(d = coil, h = 50, center = true); }
piece("coil tube", "cardboard", "#e2c79a") translate([0, yc, zc]) rotate([0, 90, 0]) difference() { cylinder(d = coil, h = coil_length + 36, center = true); cylinder(d = coil - 6, h = 2*coil_length, center = true); }
piece("coil wire", "copper", "#d8763a") translate([-coil_length/2 + 12, yc, zc]) rotate([0, 90, 0]) rotate_extrude() polygon(concat([[coil/2, 0]], [for (i = [0 : 2*turns_shown]) [coil/2 + (i % 2 == 0 ? 0.8 : 3), i*p/2]], [[coil/2, turns_shown*p]]));
piece("tuning capacitor", "bought", "#c3c8cc") translate([-w*0.24, -d*0.2, board]) { translate([-24, -4, 0]) cube([48, 5, 46]); translate([-24, 30, 0]) cube([48, 5, 46]); for (i = [0 : 5]) translate([0, 5 + i*4.4, 24]) rotate([-90, 0, 0]) intersection() { cylinder(d = 42, h = 1.4); translate([-30, i % 2 == 0 ? -5 : -30, -1]) cube([60, 35, 9]); } translate([0, -12, 24]) rotate([-90, 0, 0]) cylinder(d = 7, h = 46); }
turns([-w*0.24, 0, board + 24], [0, 1, 0]) piece("tuning knob", "bought", "#26282c") translate([-w*0.24, -d*0.2 - 6, board + 24]) rotate([90, 0, 0]) difference() { union() { cylinder(d = 46, h = 5, $fn = 32); cylinder(d = 34, h = 17, $fn = 32); } translate([0, 11, 17]) cube([2.6, 11, 3], center = true); translate([0, 0, -1]) cylinder(d = 7, h = 7); }
t = [[w*0.06, -d*0.12], [w*0.24, -d*0.12], [w*0.42, -d*0.12], [w*0.42, -d*0.36]];
for (q = t) piece("brass terminal", "bought", "#e0b23c") translate([q[0], q[1], board]) { translate([0, 0, -8]) cylinder(d = 4, h = 24); cylinder(d = 14, h = 4); translate([0, 0, 7]) cylinder(d = 13, h = 8); }
piece("diode", "bought", "#e4572e") translate([w*0.15, -d*0.12, board + 5.5]) rotate([0, 90, 0]) { cylinder(d = 7, h = 16, center = true); cylinder(d = 1.6, h = w*0.18 - 12, center = true); }
piece("resistor", "bought", "#5fb0d8") translate([w*0.33, -d*0.12, board + 5.5]) rotate([0, 90, 0]) { cylinder(d = 6, h = 14, center = true); cylinder(d = 1.6, h = w*0.18 - 12, center = true); }
piece("earphone", "bought", "#f5f2ea") translate([w*0.2, -d*0.36, board]) { cylinder(d1 = 26, d2 = 20, h = 11); translate([0, 0, 10]) cylinder(d1 = 11, d2 = 8, h = 11); }
piece("earphone lead", "bought", "#26282c") for (i = [0 : 4]) { l = [[w*0.2 + 12, -d*0.36, board + 3], [w*0.27, -d*0.42, board + 2], [w*0.33, -d*0.34, board + 2], [w*0.38, -d*0.4, board + 2], [w*0.42 - 4, -d*0.36, board + 5.5]]; if (i < 4) hull() { translate(l[i]) sphere(d = 3); translate(l[i + 1]) sphere(d = 3); } }
