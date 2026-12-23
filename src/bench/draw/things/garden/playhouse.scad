// Playhouse
// also: wendy house, children's playhouse, cubby house, kids' garden house, play house
// A little house for children, with a door that opens, a window with a flower box, and a porch. Grooved plywood on a light frame.
place("outside");
width = 1500;     // how wide the house is
depth = 1200;     // how deep the room is
wall = 1150;      // how high the walls are
pitch = 38;       // how steep the roof is, degrees
porch = 450;      // how deep the porch is
door = 480;       // how wide the door is
eaves = 100;      // how far the roof sticks out
W = width; D = depth + porch; yf = porch - D/2; st = 47; ply = 12; z0 = 118; z1 = z0 + wall; tp = tan(pitch); xi = W/2 - st; xe = W/2 + eaves; dx = -W*0.2; wx = W*0.24; dh = wall - 130; f = "#f4efe2"; c = "#8fc1c9"; hx = dx - door/2 - 15;
function U(x) = z1 + (xi - x)*tp;
function T(x) = U(x) + st/cos(pitch);
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module grooved(w) difference() { translate([-w/2, 0]) square([w, ply]); for (x = [-floor(w/210) : floor(w/210)]) translate([x*100 - 4, -1]) square([8, 5]); }
module ring(w, h) linear_extrude(22) difference() { square([w + 60, h + 60], center = true); square([w - 10, h - 10], center = true); }
for (i = [0 : 4]) piece("joist", "wood", "#8a6a45") translate([0, (i/4 - 0.5)*(D - st), 50]) cube([W, st, 100], center = true);
piece("floor", "plywood", "#d9b382") translate([0, 0, 109]) cube([W, D, 18], center = true);
for (s = [-1, 1]) { for (y = [-D/2 + st/2, yf + st/2, D/2 - st/2]) piece(y < yf ? "porch post" : "corner post", "wood", f) translate([s*(W - st)/2, y, z0 + (wall - st)/2]) cube([st, st, wall - st], center = true);
  piece("wall plate", "wood", f) translate([s*(W - st)/2, 0, z1 - st/2]) cube([st, D, st], center = true);
  for (y = [-D/2 + st/2, yf + st/2, (yf + D/2)/2, D/2 - st/2]) piece("rafter", "wood", f) translate([0, y, 0]) flat(st) polygon([[s*11, U(11)], [s*xi, z1], [s*W/2, z1], [s*W/2, U(W/2)], [s*xe, U(xe)], [s*xe, T(xe)], [s*11, T(11)]]);
  translate([0, 0, T(0)]) rotate([0, s*pitch, 0]) translate([s*(xe + 8)/cos(pitch)/2, 0, 6]) piece("roof sheet", "plywood", "#d9534f") cube([(xe + 8)/cos(pitch), D + 160, 12], center = true);
  piece("side sheet", "plywood", c) translate([0, (yf + D/2)/2, 0]) rotate(s*90) difference() { translate([0, -W/2 - ply, 40]) linear_extrude(U(W/2 + ply) - 42) grooved(depth); translate([0, -W/2, z0 + wall*0.6]) cube([360, 100, 360], center = true); }
  piece("side window frame", "wood", f) translate([s*(W/2 + ply), (yf + D/2)/2, z0 + wall*0.6]) rotate([90, 0, s*90]) ring(360, 360);
  piece("porch rail", "wood", f) translate([s*(W - st)/2, (yf - D/2 + st)/2, z0 + 480]) cube([22, porch - st, 47], center = true); }
piece("ridge board", "wood", f) translate([-11, -D/2, U(11)]) cube([22, D, T(11) - U(11)]);
for (y = [-D/2 + st/2, yf + st/2, D/2 - st/2]) piece("cross plate", "wood", f) translate([0, y, z1 - st/2]) cube([W - 2*st, st, st], center = true);
for (s = [-1, 1]) piece("front sheet", "plywood", c) translate([0, yf - ply, 0]) difference() { intersection() { linear_extrude(4000) grooved(W); flat(100) polygon([[0, z0], [s*W/2, z0], [s*W/2, z1 - st], [s*xi, z1 - st], [s*xi, T(xi)], [0, T(0)]]); }
  translate([dx, 0, z0 + dh/2 - 1]) cube([door, 100, dh + 2], center = true); translate([wx, 0, z0 + wall*0.6]) cube([400, 100, 400], center = true); }
for (s = [-1, 1]) piece("back sheet", "plywood", c) rotate(180) intersection() { translate([0, -D/2 - ply, 0]) linear_extrude(4000) grooved(W + 2*ply); flat(3*D) polygon([[0, 40], [s*W, 40], [s*W, T(W)], [0, T(0)]]); }
piece("porch gable", "plywood", "#f2c230") translate([0, -D/2 - ply/2, 0]) flat(ply) difference() { polygon([[-W/2, z1 - st], [W/2, z1 - st], [W/2, T(W/2)], [0, T(0)], [-W/2, T(W/2)]]); translate([0, z1 + xi*tp*0.42]) circle(d = 150); }
translate([wx, yf - ply, z0 + wall*0.6]) { piece("window frame", "wood", f) rotate([90, 0, 0]) ring(400, 400); piece("window bar", "wood", f) translate([0, -11, 0]) flat(22) { square([20, 390], center = true); square([390, 20], center = true); }
  piece("flower box", "wood", "#d9534f") translate([0, -60, -290]) difference() { cube([420, 120, 110], center = true); translate([0, 0, 15]) cube([384, 84, 110], center = true); }
  for (i = [-2 : 2]) piece("flower", "bought", i % 2 == 0 ? "#e85d9a" : "#f2c230") translate([i*72, -60, -329]) { cylinder(d = 8, h = 130); translate([0, 0, 140]) scale([1, 1, 0.6]) sphere(d = 62, $fn = 9); } }
opens([hx, yf - ply - 2, 0], [0, 0, 1], by = -100) translate([dx, yf - ply - 2, z0 + 6]) { b = (door + 30)/4;
  for (i = [0 : 3]) piece("door board", "wood", "#e4783c") translate([(i - 1.5)*b, -11, dh/2]) difference() { cube([b - 3, 22, dh], center = true); translate([(1.5 - i)*b, 0, dh*0.27]) rotate([90, 0, 0]) cylinder(d = 170, h = 50, center = true); }
  for (z = [0.14, 0.52, 0.93]) piece("door ledge", "wood", f) translate([0, 11, dh*z]) cube([door - 24, 22, 75], center = true);
  piece("door knob", "bought", "#2b2d30") translate([door/2 - 40, -22, dh*0.5]) rotate([90, 0, 0]) { cylinder(d = 14, h = 20); translate([0, 0, 18]) sphere(d = 40, $fn = 16); } }
