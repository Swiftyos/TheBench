// Function generator
// also: signal generator, wave generator, tone generator, waveform generator
// Makes smooth, square or pointed waves to test a circuit or a speaker with. Pick the shape with a button and turn the big knob to go faster or slower.
place("desk");
width = 226;      // how wide it is
height = 92;      // how high it is
depth = 150;      // how deep it is
wall = 2.4;       // how thick the walls are
tilt = 5;         // how far the front looks up, degrees
corner = 10;      // how round the corners are
w = max(width, 212); h = max(height, 86); d = max(depth, 130); f = -d/2; sw = w*0.42; sh = 50; xs = -w/2 + 14 + sw/2; zs = h - 14 - sh/2; xk = w/2 - 40; zk = h - 40; xb = xs + sw/2 + 20; n = 24; pt = 4; r = d/2 - 18; lf = 9 + 2*r*tan(tilt);
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
function wave(s, x) = s == 0 ? sin(x*360) : s == 1 ? (x < 0.5 ? 1 : -1) : (x < 0.25 ? 4*x : x < 0.75 ? 2 - 4*x : 4*x - 4);
module line(s, l, a, t) polygon(concat([for (i = [0 : n]) [(i/n - 0.5)*l, wave(s, i/n)*a + t]], [for (i = [n : -1 : 0]) [(i/n - 0.5)*l, wave(s, i/n)*a - t]]));
translate([0, 0, r*sin(tilt) + 9*cos(tilt)]) rotate([-tilt, 0, 0]) {
  piece("case", "printed plastic", "#2f8f8b") difference() { block(w, h, d, corner); translate([0, 0, wall]) block(w - 2*wall, h - 2*wall, d + 2, corner - 2); for (i = [-4 : 4]) translate([i*12, d*0.1, h]) cube([5, d*0.5, 20], center = true); }
  piece("front panel", "printed plastic", "#f5f2ea") difference() { translate([0, f + pt/2, wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, pt, corner - 2.2); front(xs, zs) cube([sw, sh, 20], center = true); for (i = [0 : 2]) front(xb + 21, zs + 17 - i*17) translate([0, 0, -1.2]) linear_extrude(4) line(i, 15, 4, 0.9); }
  piece("display", "bought", "#bfe6ff") front(xs, zs) difference() { translate([0, 0, -4]) cube([sw - 0.4, sh - 0.4, 8], center = true); translate([0, 6, -1.4]) linear_extrude(4) { line(0, sw - 18, 9, 1); } translate([0, -17, -1.4]) linear_extrude(4) text("440 HZ", size = 9, halign = "center"); }
  for (i = [0 : 2]) piece("button", "bought", ["#ff7a3d", "#ffc53d", "#4f9be0"][i]) front(xb, zs + 17 - i*17) { translate([0, 0, -12]) cylinder(d = 9, h = 13); cylinder(d = 13, h = 3); }
  piece("knob", "bought", "#ff7a3d") front(xk, zk) { translate([0, 0, -13]) cylinder(d = 7, h = 14); translate([0, 0, -17]) cylinder(d = 17, h = 13); difference() { cylinder(d1 = 50, d2 = 44, h = 18, $fn = 40); translate([10, 10, 18]) cylinder(d = 11, h = 6, center = true); } }
  for (s = [-1, 1]) piece("output socket", "bought", "#c3c8cc") front(xs + s*sw*0.26, 13) { translate([0, 0, -12]) cylinder(d = 10, h = 13); cylinder(d = 15, h = 2); translate([0, 0, 1]) difference() { cylinder(d = 11, h = 11); translate([0, 0, 4]) cylinder(d = 7, h = 9); } }
  piece("power switch", "bought", "#c8372d") front(xk, 13) { translate([0, 0, -8]) cube([18, 9, 17], center = true); translate([0, 0, 1.5]) cube([22, 13, 3], center = true); }
  piece("back", "printed plastic", "#2b3a55") translate([0, d/2 - pt/2, wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, pt, corner - 2.2);
  piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.2, 10, wall + 7]) cube([70, 54, 14], center = true);
  piece("amplifier board", "bought", "#1f6f4a") translate([w*0.24, 10, wall + 7]) cube([50, 60, 14], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([-w*0.3, d/2 - 6, wall + 8]) cube([9, 13, 5], center = true);
  for (s = [-1, 1]) piece("front foot", "rubber", "#26282c") translate([s*(w/2 - 24), -r, 0]) hull() { translate([0, 0, -1]) cylinder(d = 18, h = 1); translate([0, 0, 6 - lf]) sphere(d = 12); }
  for (s = [-1, 1]) piece("back foot", "rubber", "#26282c") translate([s*(w/2 - 24), r, 0]) hull() { translate([0, 0, -1]) cylinder(d = 18, h = 1); translate([0, 0, -3]) sphere(d = 12); }
}
