// Pocket computer
// also: handheld computer, palmtop, tiny computer, pocket terminal, hand-held messenger
// A real computer that fits in one hand. You type with your thumbs on the little keys under the screen.
place("hand");
width = 90;       // how wide it is
length = 162;     // how long it is
thick = 21;       // how thick it is
rows = 4;         // how many rows of keys there are
wall = 2.4;       // how thick the case is
corner = 12;      // how round the corners are
held = 44;        // how far it's tipped towards you, degrees
w = max(width, 84); kh = rows*10.5 + 3; L = max(length, kh + 96); t = max(thick, 20); kw = w - 14; sw = w - 16; sh = min(L - kh - 40, 74); yk = -L/2 + 10 + kh/2; ys = L/2 - 12 - sh/2; yb = (yk + kh/2 + ys - sh/2)/2; b = 3;
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(L/2 - corner)]) circle(r = corner + o, $fn = 32);
rotate([held, 0, 0]) {
  piece("case", "printed plastic", "#ffc53d") difference() { union() { translate([0, 0, b]) linear_extrude(t - b - 2) plan(0); hull() { translate([0, 0, t - 2.1]) linear_extrude(0.1) plan(0); translate([0, 0, t - 0.1]) linear_extrude(0.1) plan(-2); } } linear_extrude(t - wall) plan(-wall); translate([0, ys, t]) cube([sw, sh, 20], center = true); translate([0, yk, t]) cube([kw, kh, 20], center = true); }
  piece("back", "printed plastic", "#2b3a55") linear_extrude(b) plan(0);
  piece("display", "bought", "#a9e0ff") translate([0, ys, t]) difference() { translate([0, 0, -5]) cube([sw - 0.4, sh - 0.4, 7], center = true); translate([-sw/2 + 8, sh/2 - 18, -2.6]) linear_extrude(4) { text("HELLO", size = 11); translate([0, -15]) square([sw*0.6, 3]); translate([0, -23]) square([sw*0.42, 3]); translate([0, -31]) square([sw*0.52, 3]); } }
  piece("thumb keypad", "bought", "#26282c") translate([0, yk, t]) { translate([0, 0, -4]) cube([kw - 0.4, kh - 0.4, 5], center = true); for (j = [0 : rows - 1], i = [0 : 9]) translate([(i - 4.5)*(kw - 2)/10, (j - (rows - 1)/2)*10.5, -1.6]) hull() { cube([(kw - 2)/10 - 1.4, 8.6, 0.4], center = true); translate([0, 0, 3]) cube([(kw - 2)/10 - 3, 6.6, 0.4], center = true); } }
  piece("joystick", "bought", "#ff5a3d") translate([0, yb, t]) { translate([0, 0, -11]) cube([13, 9, 7], center = true); translate([0, 0, -8]) cylinder(d = 5, h = 9); cylinder(d = 9, h = 3); }
  for (s = [-1, 1]) piece("button", "bought", s < 0 ? "#46b857" : "#e4572e") translate([s*w*0.28, yb, t]) { translate([0, 0, -6]) cube([15, 5, 12], center = true); cube([18, 7, 3], center = true); }
  piece("antenna", "bought", "#26282c") translate([w/2 - 14, L/2, t/2]) rotate([-90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 7, h = 8); cylinder(d = 11, h = 26); }
  piece("computer board", "bought", "#1f6f4a") translate([0, ys, b + 4]) cube([66, 32, 8], center = true);
  piece("battery pack", "bought", "#3d6fb5") translate([0, yk + 6, b + 4]) cube([66, 52, 8], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([0, -L/2 + 4, b + 3]) cube([9, 8.6, 4], center = true);
}
