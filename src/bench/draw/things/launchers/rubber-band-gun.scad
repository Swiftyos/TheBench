// Rubber band gun
// also: rubber band shooter, elastic band gun, wooden toy blaster
// A brightly painted wooden toy. Hook a rubber band over the front peg and a notch of the star wheel. Each pull of the trigger lets the wheel go round one notch, and the band flies off.
place("hand");
length = 300;     // how long it is
barrel = 34;      // how high the front part is
grip = 110;       // how long the handle is
thick = 18;       // how thick the wood is
star = 50;        // how wide the star wheel is
points = 8;       // how many points the star wheel has
bands = 4;        // how many bands are loaded
zt = grip + barrel; yb = length*0.36; yf = yb - length; ys = yb - 44; zs = zt + star*0.32; red = "#e8452f"; blue = "#2f7fc4"; gold = "#ffc93c"; green = "#3f9a5a";
module side(w) rotate([90, 0, 90]) linear_extrude(w, center = true) children();
piece("body", "wood", gold) side(thick) difference() { union() { translate([yf, grip]) square([length - 20, barrel]); hull() { translate([yb - 70, grip]) square([70, 2]); translate([yb - 76, grip + barrel - 2]) square([76, 2]); } hull() { translate([yb - 66, grip - 1]) square([52, 2]); translate([yb - 14, 14]) circle(d = 28); translate([yb - 46, 14]) circle(d = 28); } difference() { translate([yb - 96, grip - 22]) offset(8) square([56, 32], center = true); translate([yb - 94, grip - 20]) offset(6) square([42, 22], center = true); } } translate([ys, zs]) circle(d = star + 8); translate([yf + 60, grip + barrel/2]) circle(d = 14); translate([yf + 90, grip + barrel/2]) circle(d = 14); translate([yf + 120, grip + barrel/2]) circle(d = 14); }
for (s = [-1, 1]) { piece("cheek", "plywood", s < 0 ? blue : red) translate([s*(thick/2 + 3), 0, 0]) side(6) difference() { hull() { translate([ys, zs]) circle(d = 36); translate([yb - 76, grip + 6]) circle(d = 12); translate([yb - 10, grip + 6]) circle(d = 12); translate([yb - 10, zt - 6]) circle(d = 12); } }
  piece("grip side", "plywood", s < 0 ? blue : red) translate([s*(thick/2 + 3), 0, 0]) side(6) hull() { translate([yb - 52, grip - 14]) circle(d = 20); translate([yb - 26, grip - 14]) circle(d = 20); translate([yb - 20, 20]) circle(d = 20); translate([yb - 40, 20]) circle(d = 20); } }
turns([0, ys, zs], [1, 0, 0]) { piece("star wheel", "plywood", red) translate([0, ys, zs]) side(12) difference() { circle(d = star); for (i = [0 : points - 1]) rotate(i*360/points) translate([star/2, 0]) circle(d = star*0.24); } piece("pin", "steel", "#c9ccd0") translate([0, ys, zs]) rotate([0, 90, 0]) cylinder(d = 5, h = thick + 16, center = true); }
piece("front peg", "wood", red) translate([0, yf + 8, zt]) { translate([0, 0, -12]) cylinder(d = 8, h = 24); translate([0, 0, 12]) sphere(d = 14); }
opens([0, yb - 84, grip + 10], [1, 0, 0], by = 14) piece("trigger", "wood", green) side(9) { hull() { translate([yb - 84, grip + 10]) circle(d = 14); translate([yb - 86, grip - 20]) circle(d = 9); } hull() { translate([yb - 86, grip - 20]) circle(d = 9); translate([yb - 96, grip - 28]) circle(d = 8); } }
for (i = [0 : bands - 1]) let (a = 90 + i*360/points, y0 = ys + star*0.41*cos(a), z0 = zs + star*0.41*sin(a)) if (sin(a) > -0.2) piece("rubber band", "rubber", ["#e8452f", "#2f7fc4", "#3f9a5a", "#f28a2f"][i % 4]) for (s = [-1, 1]) hull() { translate([s*7, yf + 8, zt + 4 + i*0.01]) sphere(d = 2.5, $fn = 8); translate([s*7, y0, z0]) sphere(d = 2.5, $fn = 8); }
piece("sight", "wood", green) translate([0, yf + 34, zt]) side(6) polygon([[-10, 0], [10, 0], [2, 14], [-6, 14]]);
