// MIDI controller
// also: beat pad, pad controller, music controller, launch pad, finger drum pad
// It makes no sound itself: it tells the computer which note to play. Tap the glowing pads, turn the knobs and push the sliders.
place("desk");
pads = 4;         // how many pads there are in a row
pad = 34;         // how big the pads are
front = 24;       // how high the front is
tilt = 5;         // how far it slopes, degrees
wall = 3;         // how thick the walls are
corner = 10;      // how round the corners are
p = pad + 6; g = pads*p; side = 104; w = g + side + 34; d = max(g, 150) + 24; h = max(front, 24); b = h + d*tan(tilt); xp = -w/2 + 14 + g/2; xs = w/2 - 14 - side/2; c = ["#ff5ac8", "#46d7ff", "#ffd23d", "#6be07a", "#ff7a3d", "#9a6bff"];
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(d/2 - corner)]) circle(r = corner + o, $fn = 32);
module under(o) translate([0, -d/2, h - o]) rotate([tilt, 0, 0]) translate([-w, -d, -500]) cube([2*w, 3*d, 500]);
module on(x, y) translate([0, -d/2, h]) rotate([tilt, 0, 0]) translate([x, (y + d/2)/cos(tilt), 0]) children();
piece("case", "printed plastic", "#f5f2ea") difference() { intersection() { linear_extrude(b + 10) plan(0); under(3); } translate([0, 0, wall]) linear_extrude(b + 10) plan(-wall); }
piece("top panel", "printed plastic", "#26282c") difference() { intersection() { linear_extrude(b + 10) plan(0); under(0); } under(3); for (i = [0 : 3]) on(xs + (i - 1.5)*26, -d/2 + 48) cube([4, 58, 20], center = true); }
for (j = [0 : pads - 1], i = [0 : pads - 1]) on(xp + (i - (pads - 1)/2)*p, (j - (pads - 1)/2)*p) piece("trigger pad", "bought", (i + j)%3 == 0 ? c[(i + 2*j)%6] : (i + j)%3 == 1 ? "#dfe3e6" : c[(i*2 + j + 1)%6]) { translate([0, 0, -4.4]) cube([pad - 8, pad - 8, 10], center = true); hull() { translate([0, 0, 0.5]) cube([pad, pad, 1], center = true); translate([0, 0, 4]) cube([pad - 3, pad - 3, 1], center = true); } }
for (j = [0, 1], i = [0 : 3]) on(xs + (i - 1.5)*26, d/2 - 22 - j*28) piece("knob", "bought", j ? "#dfe3e6" : "#ff7a3d") { translate([0, 0, -9]) cylinder(d = 7, h = 10); translate([0, 0, -14]) cylinder(d = 15, h = 10.8); difference() { cylinder(d1 = 19, d2 = 16, h = 14); rotate(60 - (i + j)*40) translate([0, 5, 14]) cube([2, 8, 4], center = true); } }
for (i = [0 : 3]) on(xs + (i - 1.5)*26, -d/2 + 48 + [12, -6, 18, 2][i]) slides([0, 1, 0], by = 8) piece("fader", "bought", c[i]) { translate([0, 0, -6]) cube([3.4, 8, 14], center = true); translate([0, 0, 5]) difference() { cube([14, 20, 10], center = true); translate([0, 0, 5]) cube([20, 2.4, 3], center = true); } }
piece("microcontroller board", "bought", "#1f6f4a") translate([xs, d/2 - wall - 32, wall + 3]) cube([54, 54, 6], center = true);
piece("USB socket", "bought", "#8a8d90") translate([xs, d/2 - 5, wall + 9]) cube([12, 11, 8], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 20), y*(d/2 - 18), -3]) cylinder(d = 14, h = 3);
