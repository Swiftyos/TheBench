// Mars rover
// also: six-wheeled rover, planetary rover, rocker bogie rover, space rover
// Six wheels on rocking legs. When one climbs a stone the others stay on the ground, and a bar across the top keeps the body level between the two sides.
place("floor");
length = 250;     // how long the body is
width = 170;      // how wide the body is
clear = 130;      // how far the body is off the ground
base = 390;       // how far apart the front and back wheels are
wheel = 92;       // how big the wheels are across
tread = 52;       // how wide the wheels are
mast = 170;       // how high the mast is
r = wheel/2; high = 66; roof = clear + high; xa = width/2 + 8; xw = xa + 16 + tread/2; py = -base*0.05; pz = clear + 26; by = base*0.25; bz = wheel + 26; bar_z = roof + 20;
module link(p, w) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) circle(d = w); translate(p[i + 1]) circle(d = w); }
module side(s, x, t) translate([s*x, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
piece("body", "printed plastic", "#f4f1e8") difference() { translate([0, 0, clear]) linear_extrude(high) offset(12) square([width - 24, length - 24], center = true); translate([0, 0, clear + 4]) linear_extrude(high) offset(9) square([width - 24, length - 24], center = true); }
piece("deck", "aluminium", "#c9ccd0") translate([0, 0, roof]) linear_extrude(3) offset(12) square([width - 24, length - 24], center = true);
piece("battery pack", "bought", "#26282c") translate([0, 50, clear + 24]) cube([100, 70, 40], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -40, clear + 11]) cube([54, 70, 14], center = true);
piece("solar panel", "bought", "#1b2f5c") translate([0, length*0.27, roof + 5]) cube([width - 14, length*0.4, 4], center = true);
for (s = [-1, 1]) {
  piece("pivot pin", "steel", "#8a8d90") translate([s*(xa - 6), py, pz]) rotate([0, 90, 0]) cylinder(d = 10, h = 26, center = true);
  opens([s*xa, py, pz], [1, 0, 0], by = 14) {
    piece("rocker", "printed plastic", "#e0a526") { side(s, xa, 8) { link([[py, bar_z], [py, pz], [by, bz]], 18); link([[py, pz], [-base/2 + 34, clear + 6], [-base/2, r]], 18); } side(s, xa + 4.25, 16.5) translate([-base/2, r]) circle(d = 28); }
    piece("bogie pin", "steel", "#8a8d90") translate([s*(xa + 4), by, bz]) rotate([0, 90, 0]) cylinder(d = 8, h = 20, center = true);
    opens([s*xa, by, bz], [1, 0, 0], by = 20) piece("bogie", "printed plastic", "#e0a526") side(s, xa + 8.5, 8) link([[0, r], [by, bz], [base/2, r]], 18);
    for (y = [-base/2, 0, base/2]) {
      piece("gear motor", "bought", "#5b6067") translate([s*(xa + 12.5 + tread*0.4), y, r]) rotate([0, 90, 0]) cylinder(d = 25, h = tread*0.8, center = true);
      turns([s*xw, y, r], [1, 0, 0]) piece("wheel", "printed plastic", "#3a3d42") translate([s*xw, y, r]) rotate([0, 90, 0]) {
        linear_extrude(tread, center = true) difference() { union() { circle(d = wheel - 5); for (a = [0 : 18 : 342]) rotate(a) translate([r - 2.5, 0]) square([5, 4], center = true); } circle(d = wheel - 14); }
        translate([0, 0, s*(tread/2 - 5)]) linear_extrude(6, center = true) { circle(d = 34); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.28, 0]) square([wheel*0.36, 9], center = true); }
      }
    }
  }
  piece("bar link", "steel", "#8a8d90") translate([s*(xa - 8), py + 26, bar_z]) rotate([90, 0, 0]) cylinder(d = 6, h = 60, center = true);
}
piece("bar post", "aluminium", "#c9ccd0") translate([0, py + 50, roof + 3]) cylinder(d = 18, h = bar_z - roof - 7);
turns([0, py + 50, bar_z], [0, 0, 1], by = 20) piece("balance bar", "aluminium", "#d8a13a") translate([0, py + 50, bar_z]) cube([2*xa, 16, 8], center = true);
piece("mast", "aluminium", "#c9ccd0") translate([-width*0.28, -length*0.36, roof + 3]) cylinder(d = 16, h = mast);
turns([-width*0.28, -length*0.36, roof], [0, 0, 1], by = 300) translate([-width*0.28, -length*0.36, roof + 3 + mast]) {
  piece("camera head", "printed plastic", "#f4f1e8") translate([0, 0, 18]) rotate([90, 0, 0]) linear_extrude(38, center = true) offset(7) square([72, 22], center = true);
  for (s = [-1, 1]) piece("camera", "bought", "#17191c") translate([s*20, -19, 18]) rotate([90, 0, 0]) cylinder(d = 22, h = 10);
}
