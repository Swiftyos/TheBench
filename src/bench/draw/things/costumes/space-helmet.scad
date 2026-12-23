// Space helmet
// also: astronaut helmet, spaceman helmet, toy space helmet, astronaut costume
// A big round paper helmet with a gold see-through visor that tips up, knobs at the ears and a ring that sits on the shoulders. It's for dressing up.
place("body");
wide = 330;       // how wide the helmet is
window = 235;     // how wide the window is
high = 170;       // how high the window is
ear = 96;         // how wide the ear knobs are
ring = 260;       // how wide the shoulder ring is
aerial = 90;      // how long the aerial is
paper = 3;        // how thick the shell is
r = wide/2; k = wide/330; zr = 34; zc = zr + sqrt(r*r - pow(ring/2 - 14, 2)); white = "#f4f6f8"; red = "#e4344f"; blue = "#2456a6"; grey = "#9aa5b1";
module window_(o) translate([0, 0, zc]) rotate([90, 0, 0]) linear_extrude(400) offset(38*k) square([window + 2*o - 76*k, high + 2*o - 76*k], center = true);
module ball(o) translate([0, 0, zc]) sphere(r = r + o);
piece("shell", "papier-mâché", white) difference() { ball(0); ball(-paper); window_(0); translate([0, 0, zr - 200]) cylinder(d = 600, h = 200); translate([0, 0, zr + r*2*0.98]) cylinder(d = 5, h = 30); }
piece("window edge", "foam", grey) difference() { intersection() { ball(5); window_(12); } ball(0); window_(0); }
piece("shoulder ring", "foam", grey) difference() { cylinder(d = ring + 24, h = zr); translate([0, 0, -1]) cylinder(d = ring - 34, h = zr + 2); ball(0); }
piece("red ring", "foam", red) translate([0, 0, zr*0.3]) difference() { cylinder(d = ring + 34, h = zr*0.4); translate([0, 0, -1]) cylinder(d = ring + 24, h = zr); }
/* The visor turns on the ear knobs. */
opens([0, 0, zc], [1, 0, 0], 62) {
  piece("visor", "clear plastic", "#f2b134") difference() { intersection() { ball(9); window_(20); } ball(6); }
  for (s = [-1, 1]) piece("visor arm", "foam", white) difference() { intersection() { ball(9); translate([s > 0 ? 0 : -400, -r*0.95, zc - 14]) cube([400, r*0.98, 28]); } ball(5); window_(20); }
}
for (s = [-1, 1]) translate([s*(r + 9 - 1), 0, zc]) rotate([0, s*90, 0]) { piece("ear knob", "foam", red) { cylinder(d1 = ear, d2 = ear*0.86, h = 18); } piece("knob middle", "foam", grey) translate([0, 0, 18]) cylinder(d1 = ear*0.5, d2 = ear*0.4, h = 9); piece("knob base", "foam", white) difference() { translate([0, 0, -26]) cylinder(d = ear*0.5, h = 26); translate([0, 0, -r - 8]) sphere(r = r); } }
piece("aerial", "wire", grey) translate([0, 0, zc + r - 3]) cylinder(d = 4, h = aerial);
piece("aerial ball", "wood", red) difference() { translate([0, 0, zc + r + aerial]) sphere(d = 22); translate([0, 0, zc]) cylinder(d = 4, h = r + aerial - 3); }
piece("stripe", "card", blue) difference() { intersection() { ball(1); translate([-300, -r*0.02, zc - 400]) cube([600, 26*k, 800]); } ball(0); translate([0, 0, zr - 200]) cylinder(d = 600, h = 200); for (s = [-1, 1]) translate([s*r, 0, zc]) rotate([0, 90, 0]) cylinder(d = ear, h = 90, center = true); }
piece("star", "card", "#ffcf3f") difference() { intersection() { ball(1); translate([0, 0, zc]) rotate([90 - 58, 0, 0]) linear_extrude(400) polygon([for (i = [0 : 9]) (i%2 ? 12 : 29)*k*[sin(i*36), cos(i*36)]]); } ball(0); }
