// Underwater robot
// also: underwater ROV, remotely operated vehicle, underwater drone, submarine robot
// Pipes make the frame, and foam on top lets it hang in the water without sinking. Two motors push it along, one takes it up and down, and a camera looks out through a clear dome.
place("water");
length = 420;     // how long the frame is
width = 360;      // how wide the frame is
height = 230;     // how high the frame is
pipe = 32;        // how thick the pipes are
hull = 110;       // how wide the watertight tube is
prop = 76;        // how big the propellers are
r = pipe/2; X = width/2 - r; Y = length/2 - r; Z = height - r; zc = height*0.52; hl = length*0.5; yc = -length*0.08; front = yc - hl/2; back = yc + hl/2; tx = X - r - prop/2 - 12; tz = pipe + prop/2 + 12;
module tube(n, c, l) piece(n, "PVC pipe", c) difference() { cylinder(d = pipe, h = l - 2*sqrt(5*pipe + 5) - 0.2, center = true); cylinder(d = pipe - 4, h = l, center = true); }
for (s = [-X, X], z = [r, Z]) translate([s, 0, z]) { rotate([90, 0, 0]) tube("long pipe", "#ffc21f", 2*Y); for (y = [-Y, Y]) piece("pipe corner", "bought", "#ffc21f") translate([0, y, 0]) sphere(d = pipe + 6); }
for (y = [-Y, Y]) { for (s = [-X, X]) translate([s, y, (r + Z)/2]) tube("post", "#ffc21f", Z - r); for (z = [r, Z]) translate([0, y, z]) rotate([0, 90, 0]) tube("cross pipe", "#f7f5ef", 2*X); }
for (s = [-1, 1]) piece("float", "foam", "#ff7a1f") translate([s*(X - r - 30), 0, Z + 2]) rotate([90, 0, 0]) linear_extrude(2*Y - pipe - 12, center = true) offset(14) square([28, 22], center = true);
translate([0, 0, zc]) {
  piece("watertight tube", "clear plastic", "#bfe0ea") translate([0, yc, 0]) rotate([90, 0, 0]) linear_extrude(hl, center = true) difference() { circle(d = hull); circle(d = hull - 6); }
  piece("back cap", "aluminium", "#8d9298") translate([0, back, 0]) rotate([-90, 0, 0]) { cylinder(d = hull + 10, h = 10); for (a = [0 : 60 : 300]) rotate(a) translate([hull*0.3, 0, 10]) cylinder(d = 12, h = 8); }
  piece("front ring", "aluminium", "#8d9298") translate([0, front, 0]) rotate([90, 0, 0]) linear_extrude(10) difference() { circle(d = hull + 10); circle(d = hull - 8); }
  piece("camera dome", "clear plastic", "#9fd0e6") translate([0, front - 10, 0]) rotate([90, 0, 0]) difference() { sphere(d = hull); sphere(d = hull - 6); translate([0, 0, -hull]) cube(2*hull, center = true); }
  piece("camera", "bought", "#26282c") translate([0, front - 10, -2.5]) { cube([25, 24, 25], center = true); rotate([90, 0, 0]) cylinder(d = 16, h = 20); }
  piece("shelf", "aluminium", "#8d9298") translate([0, yc - 12, -16]) cube([hull*0.82, hl + 20, 2], center = true);
  piece("battery pack", "bought", "#ffd23f") translate([0, yc + hl*0.22, 2]) cube([62, 80, 34], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, yc - hl*0.2, -8]) cube([54, 70, 14], center = true);
}
for (y = [-1, 1]) piece("tube holder", "printed plastic", "#26282c") translate([0, yc + y*hl*0.3, 0]) rotate([90, 0, 0]) linear_extrude(16, center = true) difference() { union() { translate([0, zc]) circle(d = hull + 12); for (s = [-1, 1]) hull() { translate([s*hull*0.4, zc]) circle(d = 14); translate([s*(X - r + 3), Z]) circle(d = 14); } } translate([0, zc]) circle(d = hull); }
module thruster(i) { piece("motor", "bought", "#26282c") { cylinder(d = 34, h = 62, center = true); translate([0, 0, 28]) cylinder(d = 6, h = 26); }
  piece("guard", "printed plastic", "#ff7a1f") translate([0, 0, 40]) { linear_extrude(34, center = true) difference() { circle(d = prop + 14); circle(d = prop + 6); } translate([0, 0, -18]) for (a = [0 : 60 : 120]) rotate(a) difference() { cube([prop + 10, 6, 6], center = true); cylinder(d = 34, h = 9, center = true); } }
  turns([0, 0, 0], [0, 0, 1]) piece("propeller", "printed plastic", "#f7f5ef") translate([0, 0, 46]) mirror([0, i, 0]) { cylinder(d = 16, h = 14, center = true); for (a = [0 : 90 : 270]) rotate(a) hull() { translate([7, 0, 0]) rotate([45, 0, 0]) cube([2, 14, 2], center = true); translate([prop/2 - 1, 0, 0]) rotate([25, 0, 0]) cube([2, 24, 2], center = true); } } }
for (s = [0, 1]) translate([(s*2 - 1)*tx, Y - 76, tz]) rotate([-90, 0, 0]) thruster(s);
for (s = [-1, 1]) piece("motor clamp", "printed plastic", "#26282c") translate([0, Y - 82, 0]) rotate([90, 0, 0]) linear_extrude(22, center = true) difference() { hull() { translate([s*tx, tz]) circle(d = 46); translate([s*X, r]) circle(d = pipe); } translate([s*tx, tz]) circle(d = 34); }
translate([0, Y - r - prop/2 - 10, Z - 40]) { thruster(0); piece("motor plate", "printed plastic", "#26282c") translate([0, 0, 40]) linear_extrude(6, center = true) difference() { square([2*X - pipe, prop], center = true); circle(d = prop + 14); } }
piece("tether", "rope", "#ffc21f") for (i = [0 : 7]) hull() for (k = [i, i + 1]) let (t = k/8, u = 1 - t) translate(u*u*[-hull*0.3, back + 14, zc] + 2*t*u*[-hull*0.7, back + 36, zc] + t*t*[-hull*0.65, back + 8, height + 170]) sphere(d = 9);
