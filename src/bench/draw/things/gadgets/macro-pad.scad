// Macro pad
// also: mini keyboard, shortcut keypad, stream pad, programmable keys, number pad
// A little keyboard for shortcuts: each key does whatever you set it to. The knob turns the sound up and down.
place("desk");
across = 4;       // how many keys there are in a row
rows = 3;         // how many rows there are
pitch = 19;       // how far apart the keys are
height = 22;      // how high the front is
tilt = 6;         // how far it slopes, degrees
wall = 3;         // how thick the walls are
corner = 8;       // how round the corners are
head = 34; w = max(across*pitch, 74) + 16; d = rows*pitch + head + 16; h = max(height, 21); b = h + d*tan(tilt); caps = ["#ff7a3d", "#ffc53d", "#58b0a6", "#f5f2ea"];
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(d/2 - corner)]) circle(r = corner + o, $fn = 32);
module under(o) translate([0, -d/2, h - o]) rotate([tilt, 0, 0]) translate([-w, -d, -400]) cube([2*w, 3*d, 400]);
module on(x, y) translate([0, -d/2, h]) rotate([tilt, 0, 0]) translate([x, y/cos(tilt), 0]) children();
piece("case", "printed plastic", "#2b3a55") difference() { intersection() { linear_extrude(b + 10) plan(0); under(3); } translate([0, 0, wall]) linear_extrude(b + 10) plan(-wall); }
piece("top plate", "printed plastic", "#f5f2ea") difference() { intersection() { linear_extrude(b + 10) plan(0); under(0); } under(3); on(-w/2 + 32, 8 + rows*pitch + head/2) cube([40, 20, 20], center = true); }
for (i = [0 : across - 1], j = [0 : rows - 1]) on((i - (across - 1)/2)*pitch, 8 + (j + 0.5)*pitch) { piece("key switch", "bought", "#26282c") { translate([0, 0, -7.2]) cube([14, 14, 13.2], center = true); cube([15.6, 15.6, 2], center = true); translate([0, 0, 3]) cube([7, 7, 5], center = true); }
  piece("keycap", "printed plastic", j == rows - 1 ? caps[0] : i == 0 ? caps[1] : i == across - 1 ? caps[2] : caps[3]) difference() { hull() { translate([0, 0, 3]) cube([pitch - 1, pitch - 1, 1], center = true); translate([0, 0.6, 11]) cube([pitch - 6, pitch - 6, 0.6], center = true); } translate([0, 0, 3]) cube([7, 7, 5], center = true); } }
on(w/2 - 22, 8 + rows*pitch + head/2) piece("knob", "bought", "#ff7a3d") { translate([0, 0, -12]) cylinder(d = 7, h = 13); translate([0, 0, -14]) cube([12, 12, 10], center = true); difference() { cylinder(d = 27, h = 15, $fn = 40); translate([0, 9, 15]) cube([2.6, 8, 4], center = true); } }
on(-w/2 + 32, 8 + rows*pitch + head/2) piece("display", "bought", "#bfe6ff") difference() { translate([0, 0, -2.6]) cube([39.6, 19.6, 5.2], center = true); translate([0, -4.5, -1]) linear_extrude(4) text("PLAY", size = 9, halign = "center"); }
piece("microcontroller board", "bought", "#1f6f4a") translate([-w/2 + wall + 27, d/2 - wall - 11, wall + 2.5]) cube([51, 21, 5], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w/2 - 24, d/2 - 4.4, wall + 5]) cube([9, 9, 4], center = true);
