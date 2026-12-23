// Multimeter
// also: electric tester, volt meter, tester with probes, digital multimeter, circuit tester
// Turn the big dial to what you want to measure, touch the two pointed probes to the circuit, and read the number. For batteries and hobby circuits, not for the mains.
place("desk");
length = 158;     // how long the body is
width = 82;       // how wide the body is
thickness = 38;   // how thick the body is
wall = 2.4;       // how thick the case is
lean = 62;        // how far it stands up, degrees
lead = 190;       // how long the wires are
L = max(length, 150); w = max(width, 76); t = max(thickness, 34); yd = -L*0.02; dial = w*0.52; ys = -L/2 + 19; rim = 4;
module slab(o, h, c) translate([0, L/2, 0]) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(L/2 - c)]) circle(r = c + o, $fn = 32);
module up() rotate([lean, 0, 0]) children();
module face(x, y) translate([x, L/2 + y, t]) children();
piece("bumper", "rubber", "#ff9a2e") difference() { up() difference() { translate([0, 0, 0]) slab(rim, t - 6, 12); translate([0, 0, 3]) slab(0, t, 12); } translate([0, 0, -50]) cube([500, 500, 100], center = true); }
up() {
  piece("case", "printed plastic", "#2f343c") difference() { translate([0, 0, 3 + wall]) { slab(0, t - 6 - wall, 12); translate([0, 0, t - 6 - wall]) hull() { slab(0, 0.1, 12); translate([0, 0, 2.9]) slab(-3, 0.1, 12); } } translate([0, 0, 0]) slab(-wall, t - wall, 12); face(0, L*0.3) cube([w*0.74, 34, 20], center = true); }
  piece("back", "printed plastic", "#f5f2ea") translate([0, 0, 3]) slab(0, wall, 12);
  piece("display", "bought", "#dbe8cf") face(0, L*0.3) difference() { translate([0, 0, -wall - 1.4]) cube([w*0.74, 34, 6], center = true); translate([0, -6, -1]) linear_extrude(4) text("12.6 V", size = 12, halign = "center"); }
  piece("dial plate", "printed plastic", "#f5f2ea") face(0, yd) difference() { cylinder(d = dial + 18, h = 1.4, $fn = 48); translate([0, 0, 0.5]) for (a = [-120 : 30 : 120]) rotate(a) translate([0, dial/2 + 5, 0]) linear_extrude(4) square([1.8, 6], center = true); translate([0, 0, -1]) cylinder(d = 9, h = 9); }
  piece("knob", "bought", "#ff9a2e") face(0, yd) { translate([0, 0, -14]) cylinder(d = 7, h = 16); translate([0, 0, -16]) cylinder(d = 20, h = 13.6); translate([0, 0, 1.4]) { cylinder(d = dial, h = 5, $fn = 48); rotate(-60) hull() { translate([0, dial/2 - 4, 5]) cylinder(d = 5, h = 8); translate([0, -dial/2 + 8, 5]) cylinder(d = 15, h = 8); } } }
  for (s = [-1, 1]) piece("probe socket", "bought", s < 0 ? "#26282c" : "#e4372e") face(s*w*0.22, ys) { translate([0, 0, -14]) cylinder(d = 10, h = 14); cylinder(d = 15, h = 1.6); translate([0, 0, 1.6]) cylinder(d = 11, h = 18); }
  piece("battery box", "bought", "#26282c") translate([0, L*0.34, 3 + wall + 8]) cube([58, 31, 16], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, L*0.62, 3 + wall + 4]) cube([51, 21, 8], center = true);
}
e = [0, L*0.66*cos(lean), L*0.66*sin(lean)]; q = e[2]*0.36;
opens(e, [1, 0, 0], by = 38) piece("folding leg", "steel", "#8a8d90") translate([0, 0, 0]) for (k = [0, 1]) rotate([90, 0, 90]) linear_extrude(k ? 0.1 : w*0.6, center = true) polygon([[e[1], e[2]], [e[1] + 2.2, e[2] + 1], [e[1] + q + 2.2, 0], [e[1] + q, 0]]);
for (s = [-1, 1]) { p = [s*w*0.22, (L/2 + ys)*cos(lean) - (t + 19)*sin(lean), (L/2 + ys)*sin(lean) + (t + 19)*cos(lean)]; c = s < 0 ? "#26282c" : "#e4372e"; x = s*(w/2 + 30); y0 = p[1] - 46;
  l = [p, [p[0] + s*3, p[1] - 16, p[2] + 4], [p[0] + s*10, p[1] - 30, p[2]*0.55], [p[0] + s*22, y0, 3], [x + s*lead*0.12, y0 - 14, 3], [x + s*lead*0.2, y0 + 20, 3], [x + s*6, y0 + lead*0.3, 6]];
  piece("wire", "bought", c) for (i = [0 : 5]) hull() { translate(l[i]) sphere(d = 5); translate(l[i + 1]) sphere(d = 5); }
  piece("probe", "bought", c) translate([x + s*6, y0 + lead*0.3, 6]) rotate([-90, 0, s*14]) { cylinder(d = 11, h = 60); translate([0, 0, 46]) cylinder(d = 15, h = 5); translate([0, 0, 60]) cylinder(d1 = 11, d2 = 5, h = 12); translate([0, 0, 72]) cylinder(d1 = 3, d2 = 1.2, h = 18); } }
