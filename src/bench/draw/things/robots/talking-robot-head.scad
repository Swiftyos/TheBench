// Talking robot head
// also: robot head, animatronic head, talking head robot, voice assistant robot, robot face
// It listens, answers through the speaker and moves its jaw in time with the words. The eyes are two little light screens, so it can blink and look round.
place("desk");
width = 200;      // how wide the head is
depth = 170;      // how deep the head is
high = 150;       // how high the head is
jaw = 50;         // how high the jaw is
eye = 66;         // how wide the eyes are
neck = 74;        // how wide the neck is
base = 180;       // how wide the base is
b = 34; zj = b + 50; zh = zj + jaw + 3; w = 3; r = 24; ex = width*0.24; ez = zh + high*0.5; teal = "#1f9aa8"; pale = "#f4ecd8"; hot = "#ff6a2a"; dark = "#26282c"; steel = "#b9bdc2"; yf = -depth/2;
module plan(o) offset(r - o) square([width - 2*r, depth - 2*r], center = true);
module cup(h, o) hull() { translate([0, 0, o]) linear_extrude(h - 14 - o) plan(o); linear_extrude(h - o) plan(12 + o); }
piece("base", "printed plastic", dark) difference() { hull() { linear_extrude(b - 8) offset(34) square(base - 68, center = true); linear_extrude(b) offset(26) square(base - 68, center = true); } translate([0, 0, -1]) linear_extrude(b - 8) offset(31) square(base - 68, center = true); translate([0, base/2, 12]) cube([10, 20, 5], center = true); }
piece("volume knob", "bought", hot) translate([0, -base/2, b/2 - 3]) rotate([90, 0, 0]) cylinder(d = 24, h = 14);
turns([0, 0, b], [0, 0, 1]) {
  piece("neck", "printed plastic", steel) translate([0, 0, b]) rotate_extrude() polygon(concat([[neck/2 - 8, 0]], [for (i = [0 : 7]) [neck/2 + (i % 2)*7, i*(zj - b)/7]], [[neck/2 - 8, zj - b]]));
  piece("lower face", "printed plastic", teal) translate([0, 0, zj]) difference() { linear_extrude(jaw) plan(0); translate([0, 0, w]) linear_extrude(jaw) plan(w); translate([0, 0, -1]) cylinder(d = neck - 16, h = 9); translate([0, yf, jaw*0.62]) cube([width*0.62, depth*0.9, jaw], center = true); }
  opens([0, 0, zj + jaw*0.5], [1, 0, 0], by = 14) piece("jaw", "printed plastic", hot) translate([0, 0, zj + jaw*0.14]) difference() { intersection() { translate([0, 0, -1]) linear_extrude(jaw*0.86) plan(-5); translate([0, yf + depth*0.18, jaw*0.42]) cube([width*0.6, depth*0.5, jaw*0.8], center = true); } translate([0, 0, w]) linear_extrude(jaw) plan(0.5); for (i = [-3 : 3]) translate([i*width*0.075, yf, jaw*0.44]) cube([width*0.045, 40, jaw*0.42], center = true); }
  piece("head", "printed plastic", teal) translate([0, 0, zh]) difference() { cup(high, 0); translate([0, 0, -1]) cup(high, w); for (s = [-1, 1]) translate([s*ex, yf, high*0.5]) cube([eye, 40, eye], center = true); }
  for (s = [-1, 1]) { piece("eye frame", "printed plastic", pale) translate([s*ex, yf, ez]) rotate([90, 0, 0]) linear_extrude(8, center = true) difference() { offset(8) square(eye, center = true); square(eye, center = true); }
    piece("LED matrix", "bought", "#101418") translate([s*ex, yf + 2, ez]) cube([eye - 1, 8, eye - 1], center = true);
    piece("lit eye", "paper", "#6fe3ff") translate([s*ex, yf - 2, ez]) rotate([90, 0, 0]) linear_extrude(0.8) difference() { circle(d = eye*0.72); translate([-s*eye*0.08, -eye*0.05]) circle(d = eye*0.34); }
    piece("eyebrow", "printed plastic", hot) translate([s*ex, yf - 4, ez + eye/2 + 18]) rotate([0, s*9, 0]) cube([eye*0.9, 8, 9], center = true);
    piece("ear", "printed plastic", hot) translate([s*width/2, 0, ez]) rotate([0, s*90, 0]) { cylinder(d = 62, h = 12); translate([0, 0, 12]) cylinder(d1 = 40, d2 = 30, h = 10); } }
  piece("nose", "printed plastic", hot) translate([0, yf - 6, zh + high*0.2]) rotate([90, 0, 90]) linear_extrude(16, center = true) polygon([[6, -8], [-8, -8], [6, 24]]);
  piece("antenna", "bought", steel) translate([0, 0, zh + high - 2]) cylinder(d = 8, h = 46);
  piece("light bulb", "bought", "#ffd23f") translate([0, 0, zh + high + 54]) sphere(d = 26);
  piece("speaker", "bought", dark) translate([0, 14, zj + w]) cylinder(d = 40, h = 20);
  piece("servo", "bought", "#2f7fc4") translate([width*0.36, 30, zj + w + 15]) cube([23, 12, 29], center = true);
}
piece("microcontroller board", "bought", "#1f7a55") translate([0, 26, b - 15]) cube([70, 54, 14], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([0, base/2 - 3, 12]) cube([9, 8, 4], center = true);
piece("microphone", "bought", dark) translate([-width*0.3, yf - 2, zh + 14]) rotate([90, 0, 0]) cylinder(d = 10, h = 6, center = true);
