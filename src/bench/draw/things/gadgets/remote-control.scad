// Remote control
// also: TV remote, universal remote, clicker, remote
// Point it at the TV and press. The little dark light at the front blinks a code that eyes can't see, but the TV can.
place("hand");
length = 176;     // how long it is
width = 50;       // how wide it is
thick = 22;       // how thick it is
rows = 4;         // how many rows of small buttons there are
wall = 2;         // how thick the case is
corner = 15;      // how round the corners are
held = 38;        // how far it's tipped towards you, degrees
L = max(length, 86 + rows*13); w = max(width, 46); t = max(thick, 21); yr = L/2 - 52; ys = yr - 36; c = min(corner, w/2 - 2); b = wall + 1.2;
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(L/2 - c)]) circle(r = c + o, $fn = 32);
module key(x, y, s, h = 3) translate([x, y, t]) { translate([0, 0, -7]) cylinder(d = s - 2, h = 7 + h - 1); hull() { cylinder(d = s, h = h - 1); cylinder(d = s - 2, h = h); } }
rotate([held, 0, 0]) {
  piece("case", "printed plastic", "#2b3a55") translate([0, 0, b]) { linear_extrude(t - b) plan(0); fillet(5, "top"); shell(wall, open = "bottom"); }
  piece("back", "printed plastic", "#f5f2ea") { linear_extrude(b) plan(0); fillet(2.4, "bottom"); }
  piece("power button", "bought", "#e4372e") key(-w*0.27, L/2 - 15, 11);
  piece("mode button", "bought", "#f5f2ea") key(w*0.27, L/2 - 15, 11);
  piece("ring pad", "bought", "#f5f2ea") translate([0, yr, t]) difference() { union() { cylinder(d1 = w - 10, d2 = w - 13, h = 3, $fn = 40); for (a = [45 : 90 : 315]) rotate(a) translate([w*0.27, 0, -6]) cylinder(d = 5, h = 7); } translate([0, 0, -1]) cylinder(d = 17, h = 9); for (a = [0 : 90 : 270]) rotate(a) translate([0, w*0.28, 2]) linear_extrude(4) polygon([[-3.4, -1.6], [3.4, -1.6], [0, 2.6]]); }
  piece("button", "bought", "#ff7a3d") key(0, yr, 14, 4);
  for (j = [0 : rows - 1], i = [-1 : 1]) piece("button", "bought", j == rows - 1 ? ["#ffc53d", "#58b0a6", "#4f9be0"][i + 1] : "#dfe3e6") key(i*(w - 14)*0.38, ys - j*13, 10);
  piece("infrared LED", "bought", "#5a2a45") translate([0, L/2, t/2]) rotate([-90, 0, 0]) { translate([0, 0, -8]) cylinder(d = 6, h = 8); sphere(d = 6); }
  piece("control board", "bought", "#1f6f4a") translate([0, L/2 - 40, t - 9]) cube([w - 10, 58, 4], center = true);
  piece("battery box", "bought", "#26282c") translate([0, -L/2 + 34, b + 7.8]) cube([31, 58, 15.6], center = true);
}
