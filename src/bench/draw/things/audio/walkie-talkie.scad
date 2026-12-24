// Walkie-talkie
// also: two-way radio, hand radio, handheld radio, kids walkie-talkie
// Hold the big button on the side to talk, and let go to listen. This is one of a pair, and the other one is just the same.
place("hand");
length = 136;     // how long the body is
width = 66;       // how wide the body is
thick = 38;       // how thick the body is
antenna = 96;     // how long the antenna is
wall = 2.4;       // how thick the case is
corner = 13;      // how round the corners are
held = 48;        // how far it's tipped towards you, degrees
L = max(length, 126); w = max(width, 62); t = max(thick, 36); b = 3.2; yd = L*0.27; ys = -L*0.1;
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(L/2 - corner)]) circle(r = corner + o, $fn = 32);
rotate([held, 0, 0]) {
  piece("case", "printed plastic", "#ffc53d") translate([0, 0, b]) { linear_extrude(t - b) plan(0); fillet(6, "top"); shell(wall, open = "bottom"); cut("wall", "top") translate([0, yd]) square([40, 22], center = true); }
  piece("back", "printed plastic", "#26282c") { linear_extrude(b) plan(0); fillet(2.4, "bottom"); }
  piece("grille", "printed plastic", "#26282c") translate([0, ys, t]) linear_extrude(2) difference() { circle(d = 50, $fn = 40); for (q = [0 : 5]) rotate(q*60) translate([9, 0]) circle(d = 6); for (q = [0 : 11]) rotate(q*30 + 15) translate([18, 0]) circle(d = 6); circle(d = 6); }
  piece("speaker", "bought", "#4a4f57") translate([0, ys, t - wall - 18]) cylinder(d = 40, h = 18);
  piece("display", "bought", "#dbe8cf") translate([0, yd, t]) difference() { translate([0, 0, -4]) cube([39.6, 21.6, 7], center = true); translate([0, -6, -1.4]) linear_extrude(4) text("CH 5", size = 12, halign = "center"); }
  for (s = [-1, 1]) piece("button", "bought", s < 0 ? "#2f8f8b" : "#e4372e") translate([s*18, -L*0.37, t]) { translate([0, 0, -8]) cylinder(d = 9, h = 10); cylinder(d = 14, h = 2.4); }
  piece("trigger button", "bought", "#e4372e") translate([-w/2, L*0.06, t*0.5]) { translate([4, 0, 0]) cube([10, 28, 10], center = true); translate([-1.6, 0, 0]) cube([3.6, 38, 15], center = true); }
  piece("antenna", "bought", "#26282c") translate([-w*0.26, L/2, t*0.5]) rotate([-90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 8, h = 10); cylinder(d = 17, h = 14); translate([0, 0, 13]) cylinder(d1 = 14, d2 = 9, h = antenna - 14); translate([0, 0, antenna]) sphere(d = 13); }
  piece("knob", "bought", "#26282c") translate([w*0.22, L/2, t*0.5]) rotate([-90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 7, h = 10); translate([0, 0, -13]) cylinder(d = 17, h = 10.6); difference() { cylinder(d = 22, h = 14); for (a = [0 : 40 : 320]) rotate(a) translate([11.6, 0, 4]) cylinder(d = 3, h = 20); } }
  piece("microphone", "bought", "#8a8d90") translate([0, -L*0.44, t - wall - 6]) cylinder(d = 9, h = 6);
  piece("radio board", "bought", "#1f6f4a") translate([0, L*0.22, b + 4]) cube([44, 50, 8], center = true);
  piece("battery box", "bought", "#3a3f47") translate([0, -L*0.24, b + 7.9]) cube([58, 31, 15.8], center = true);
}
