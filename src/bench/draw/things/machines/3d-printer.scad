// 3D printer
// also: filament printer, three D printer
// The hot nozzle draws thin layers of melted plastic. It moves sideways, the bed back and forth, and screws lift it for each layer.
place("desk");
width = 440;      // how wide the frame is
depth = 420;      // how deep the frame is
height = 460;     // how high it is
bed = 235;        // how wide the print bed is
part = 60;        // how high the print is
reel = 200;       // how wide the reel is
b = 20; X = width/2 - b/2; z0 = 24; zd = z0 + 46; zn = zd + part; zg = zn + 44; gy = 34; dark = "#26282c"; red = "#ff6a1f";
module beam(l) linear_extrude(l, center = true) difference() { square(b, center = true); for (a = [0 : 3]) rotate(a*90) translate([0, 10]) square([6, 9], center = true); }
for (s = [-1, 1]) { piece("side beam", "aluminium", dark) translate([s*X, 0, z0 + b/2]) rotate([90, 0, 0]) beam(depth); for (e = [-1, 1]) piece("foot", "rubber", dark) translate([s*X, e*(depth/2 - 24), 0]) cylinder(d = 26, h = z0);
  piece("post", "aluminium", dark) translate([s*X, gy + 26, z0 + b + (height - z0 - b)/2]) beam(height - z0 - b);
  piece("stepper motor", "bought", "#4a4e55") translate([s*(X - b/2 - 21), gy + 26, z0 + b + 1]) cube([42, 42, 40], center = true);
  piece("lift screw", "bought", "#c9ccd0") translate([s*(X - b/2 - 21), gy + 26, z0 + b + 21]) cylinder(d = 8, h = height - z0 - b - 60); }
for (y = [-depth/2 + b/2, gy + 26]) piece("cross beam", "aluminium", dark) translate([0, y, z0 + b/2]) rotate([0, 90, 0]) beam(width - 2*b);
piece("top beam", "aluminium", dark) translate([0, gy + 26, height + b/2]) rotate([0, 90, 0]) beam(width);
for (s = [-1, 1]) piece("bed rail", "steel", "#c9ccd0") translate([s*bed*0.3, -depth*0.05, z0 + b + 4]) rotate([90, 0, 0]) cylinder(d = 8, h = depth*0.88, center = true);
for (y = [-depth/2 + b/2, depth*0.36]) piece("rail holder", "printed plastic", red) translate([0, y, z0 + b + 3]) cube([bed*0.6 + 24, 16, 14], center = true);
slides([0, 1, 0], by = 60) translate([0, gy - 60, 0]) {
  for (s = [-1, 1]) piece("slide bearing", "bought", "#8d9298") translate([s*bed*0.3, 0, z0 + b + 4]) rotate([90, 0, 0]) linear_extrude(70, center = true) difference() { circle(d = 18); circle(d = 8.4); }
  piece("bed frame", "aluminium", "#8d9298") translate([0, 0, z0 + b + 14.5]) cube([bed*0.8, 90, 3], center = true);
  for (x = [-1, 1], y = [-1, 1]) piece("spring", "bought", "#ffd23f") translate([x*bed*0.36, y*38, z0 + b + 16]) cylinder(d = 9, h = 4);
  piece("heated bed", "steel", "#8d9298") translate([0, 0, zd - 4.5]) cube([bed, bed, 3], center = true);
  piece("print sheet", "steel", "#2f343b") translate([0, 0, zd - 1.5]) cube([bed - 4, bed - 4, 3], center = true);
  piece("print", "printed plastic", red) translate([0, 0, zd]) linear_extrude(part, twist = 50, scale = 1.25) for (a = [0, 45]) rotate(a) offset(5) square(part*0.6, center = true);
}
slides([0, 0, 1], by = 80) {
  for (s = [-1, 1]) piece("gantry bracket", "printed plastic", red) translate([s*(X - b/2 - 21), gy + 11, zg]) difference() { cube([44, 56, 46], center = true); translate([0, 15, 0]) cylinder(d = 14, h = 90, center = true); }
  for (z = [-12, 12]) piece("gantry rod", "steel", "#c9ccd0") translate([0, gy, zg + z]) rotate([0, 90, 0]) cylinder(d = 8, h = width - 2*b - 6, center = true);
  slides([1, 0, 0], by = 90) translate([0, gy, zg]) {
    piece("print head", "printed plastic", dark) translate([0, -12, 2]) cube([58, 44, 56], center = true);
    piece("fan", "bought", red) translate([0, -39, 4]) difference() { cube([40, 10, 40], center = true); rotate([90, 0, 0]) cylinder(d = 34, h = 6); }
    piece("nozzle", "brass", "#d9a53a") translate([0, -12, zn - zg + 0.4]) { cylinder(d1 = 2, d2 = 10, h = 8); translate([0, 0, 8]) cylinder(d = 14, h = 36 - 8 - 18.4); }
  }
}
piece("reel holder", "printed plastic", red) translate([0, gy + 26, height + b]) for (s = [-1, 1]) translate([s*40, 0, 0]) rotate([90, 0, 90]) linear_extrude(5, center = true) hull() { translate([0, 2]) square([60, 4], center = true); translate([0, reel/2 + 14]) circle(d = 26); }
turns([0, gy + 26, height + b + reel/2 + 14], [1, 0, 0]) translate([0, gy + 26, height + b + reel/2 + 14]) rotate([0, 90, 0]) { piece("reel axle", "steel", "#c9ccd0") cylinder(d = 10, h = 96, center = true); for (z = [-30, 30]) piece("reel side", "bought", dark) translate([0, 0, z]) cylinder(d = reel, h = 4, center = true); piece("filament", "bought", red) cylinder(d = reel*0.84, h = 56, center = true); }
translate([X - 40, -depth/2 - 1, z0 + 26]) rotate([-25, 0, 0]) { piece("control box", "printed plastic", dark) translate([0, -14, 0]) difference() { cube([120, 28, 64], center = true); cube([114, 22, 58], center = true); } piece("microcontroller board", "bought", "#1f7a55") translate([0, -10, 0]) cube([70, 14, 54], center = true); piece("display", "bought", "#4aa3ff") translate([-16, -29, 0]) cube([80, 4, 36], center = true); piece("knob", "bought", red) translate([42, -28, 0]) rotate([90, 0, 0]) cylinder(d = 18, h = 12); }
