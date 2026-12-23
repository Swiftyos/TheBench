// Button box
// also: control panel, switch panel, game control box, simulator panel, cockpit panel
// A sloping box full of big buttons and switches for games, shows or flight simulators. A small board inside tells the computer which one you pressed.
place("desk");
buttons = 5;      // how many buttons there are in a row
pitch = 46;       // how far apart the buttons are
front = 48;       // how high the front is
tilt = 14;        // how far it slopes, degrees
wall = 3;         // how thick the walls are
corner = 12;      // how round the corners are
w = buttons*pitch + 24; d = 2*pitch + 108; h = max(front, 46); b = h + d*tan(tilt); c = ["#e4372e", "#ffc53d", "#46b857", "#3f8fe0", "#f5f2ea", "#ff7a3d"];
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(d/2 - corner)]) circle(r = corner + o, $fn = 32);
module under(o) translate([0, -d/2, h - o]) rotate([tilt, 0, 0]) translate([-w, -d, -500]) cube([2*w, 3*d, 500]);
module on(x, y) translate([0, -d/2, h]) rotate([tilt, 0, 0]) translate([x, y/cos(tilt), 0]) children();
module at(i) translate([(i - (buttons - 1)/2)*pitch, 0, 0]) children();
piece("case", "printed plastic", "#2b3a55") difference() { intersection() { linear_extrude(b + 10) plan(0); under(3); } translate([0, 0, wall]) linear_extrude(b + 10) plan(-wall); }
piece("top panel", "printed plastic", "#26282c") intersection() { linear_extrude(b + 10) plan(0); difference() { under(0); under(3); } }
for (j = [0, 1], i = [0 : buttons - 1]) on(0, 34 + j*pitch) at(i) { piece("arcade button", "bought", c[(i + j*2)%6]) { translate([0, 0, -31]) cylinder(d = 24, h = 32); cylinder(d = 33, h = 3); translate([0, 0, 3]) cylinder(d1 = 25, d2 = 22, h = 5); } }
for (i = [0 : buttons - 1]) on(0, 2*pitch + 38) at(i) { piece("toggle switch", "bought", "#c3c8cc") { translate([0, 0, -20]) cube([13, 20, 18], center = true); translate([0, 0, -12]) cylinder(d = 10, h = 13); cylinder(d = 17, h = 2.4); rotate([i%2 ? 24 : -24, 0, 0]) cylinder(d1 = 6, d2 = 9, h = 26); }
  piece("switch label", "bought", c[i%6]) translate([0, 0, 0.5]) difference() { cube([32, 38, 1], center = true); cylinder(d = 17.4, h = 9, center = true); } }
for (i = [0 : buttons - 1]) on(0, 2*pitch + 74) at(i) piece("LED", "bought", i%2 ? "#6be07a" : "#ff4a3d") { translate([0, 0, -8]) cylinder(d = 8, h = 8); cylinder(d = 11, h = 1.4); translate([0, 0, 1.4]) sphere(d = 8); }
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.2, d/2 - wall - 30, wall + 7]) cube([70, 54, 14], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.2, d/2 - 5, wall + 14]) cube([12, 11, 11], center = true);
