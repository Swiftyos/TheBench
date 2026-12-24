// Chicken coop
// also: hen house, chicken house, poultry house, chicken run
// The hens sleep in a house on legs, walk down a ramp to a run with wire all round, and lay in a box at the side that opens from outside.
place("outside");
width = 2100;     // how wide it is with the run
depth = 900;      // how deep it is
house = 900;      // how wide the hen house is
legs = 520;       // how high the hen house is off the ground
wall = 560;       // how high its walls are
pitch = 30;       // how steep the roof is, degrees
hole = 60;        // how big the holes in the wire are
W = width; D = depth; H = house; st = 47; ply = 12; zf = legs + 18; z1 = zf + wall; hr = zf + 380; x0 = W/2 - H; tp = tan(pitch); xi = H/2 - st; xe = H/2 + 90; f = "#8a6a45"; c = "#d9664a"; w = "#f4efe2"; nest = 300; run = W - H;
function U(x) = z1 + (xi - x)*tp;
function T(x) = U(x) + st/cos(pitch);
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module bar(n, a, b) piece(n, "wood", f) translate((a + b)/2) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), abs(b[2] - a[2])], center = true);
module wire(w, h) { a = max(2, round(w/hole)); b = max(2, round(h/hole)); linear_extrude(2) { for (i = [0 : a]) translate([(w - 3)*i/a, 0]) square([3, h]); for (i = [0 : b]) translate([0, (h - 3)*i/b]) square([w, 3]); } }
module net(p, turn, w, h) piece("wire netting", "steel", "#8d9298") translate(p) rotate(turn) wire(w, h);
for (s = [-1, 1]) { y = s*(D - st)/2; for (x = [x0 + st/2, W/2 - st/2]) bar("house post", [x - st/2, y - st/2, 0], [x + st/2, y + st/2, z1 - st]); bar("run post", [-W/2, y - st/2, 0], [-W/2 + st, y + st/2, hr]);
  bar("run rail", [-W/2 + st, y - st/2, hr - st], [x0, y + st/2, hr]); bar("ground rail", [-W/2 + st, y - st/2, 0], [x0, y + st/2, st]); bar("floor rail", [x0 + st, y - st/2, legs - 75], [W/2 - st, y + st/2, legs]); bar("top rail", [x0 + st, y - st/2, z1 - st], [W/2 - st, y + st/2, z1]); }
for (z = [0, hr - st]) bar("run end rail", [-W/2, -D/2 + st, z], [-W/2 + st, D/2 - st, z + st]);
for (s = [-1, 1]) { x = x0 + H/2 + s*(H - st)/2; bar("wall plate", [x - st/2, -D/2, z1 - st], [x + st/2, D/2, z1]); bar("floor joist", [x - st/2, -D/2 + st, legs - 75], [x + st/2, D/2 - st, legs]); }
piece("floor", "plywood", "#c9a56b") translate([x0 + H/2, 0, legs + 9]) difference() { cube([H, D, 18], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*H/2, y*D/2, 0]) cube([94, 94, 50], center = true); }
net([-W/2 + 2, D/2 + 2, 0], [90, 0, 0], run - 4, hr); net([-W/2, D/2 - 2, 0], [90, 0, -90], D - 4, hr); net([-W/2 + 2, -D/2 + 2, hr], [0, 0, 0], run - ply - 6, D - 4); net([x0 + 2, D/2 + 2, 0], [90, 0, 0], H - 4, legs - 2); net([x0 + 2, -D/2, 0], [90, 0, 0], H - 4, legs - 2); net([W/2 + 2, D/2 - 2, 0], [90, 0, -90], D - 4, legs - 2);
opens([-W/2 + 4, -D/2 - 1, 0], [0, 0, 1], by = -95) translate([-W/2 + 4, -D/2 - 12, 5]) { a = run - 8; h = hr - 10; for (x = [23.5, a - 23.5]) piece("run door side", "wood", "#4f8a5b") translate([x, 0, h/2]) cube([47, 22, h], center = true); for (z = [23.5, h - 23.5]) piece("run door rail", "wood", "#4f8a5b") translate([a/2, 0, z]) cube([a - 94, 22, 47], center = true); piece("door netting", "steel", "#8d9298") translate([10, 13, 10]) rotate([90, 0, 0]) wire(a - 20, h - 20); }
translate([x0 + H/2, 0, 0]) {
  for (s = [-1, 1]) { for (y = [-1, 0, 1]) piece("rafter", "wood", f) translate([0, y*(D - st)/2, 0]) flat(st) polygon([[s*11, U(11)], [s*xi, z1], [s*H/2, z1], [s*H/2, U(H/2)], [s*xe, U(xe)], [s*xe, T(xe)], [s*11, T(11)]]);
    piece("roof sheet", "plywood", "#3f5f7a") translate([0, 0, T(0)]) rotate([0, s*pitch, 0]) translate([s*xe/cos(pitch)/2, 0, 6]) cube([xe/cos(pitch), D + 160, 12], center = true);
    piece("side wall", "plywood", c) translate([s*(H + ply)/2, 0, legs]) rotate([90, 0, 90]) linear_extrude(ply, center = true) difference() { translate([-D/2, 0]) square([D, U(H/2 + ply) - legs - 2]); if (s < 0) translate([-130, 18]) square([260, 330]); else translate([-D*0.3, 60]) square([D*0.6, 280]); }
    piece(s < 0 ? "front wall" : "back wall", "plywood", c) translate([0, s*(D + ply)/2, 0]) flat(ply) difference() { polygon([[-H/2 - ply, legs], [H/2 + ply, legs], [H/2 + ply, T(H/2 + ply)], [0, T(0)], [-H/2 - ply, T(H/2 + ply)]]); if (s < 0) { translate([-210, zf + 60]) square([420, wall - 160]); translate([0, z1 + 60]) circle(d = 90); } } }
  piece("ridge board", "wood", f) translate([-11, -D/2, U(11)]) cube([22, D, T(11) - U(11)]);
  opens([-225, -D/2 - ply - 1, 0], [0, 0, 1], by = -110) { piece("house door", "plywood", w) translate([0, -D/2 - ply - 7, zf - 20 + wall/2]) cube([450, 12, wall - 130], center = true); piece("latch", "bought", "#2b2d30") translate([190, -D/2 - ply - 18, zf + wall/2]) cube([60, 10, 26], center = true); }
  translate([H/2 + ply, 0, zf + 40]) { for (y = [-1, 0, 1]) piece("nest side", "plywood", w) translate([0, y*(D*0.3 + 6), 0]) flat(12) polygon([[0, 12], [nest, 12], [nest, 230], [0, 330]]);
    piece("nest floor", "plywood", w) translate([nest/2, 0, 6]) cube([nest, D*0.6 + 24, 12], center = true); piece("nest front", "plywood", w) translate([nest + 6, 0, 115]) cube([12, D*0.6 + 24, 230], center = true);
    opens([2, 0, 334], [0, 1, 0], by = -80) piece("nest lid", "plywood", "#3f5f7a") rotate([90, 0, 0]) linear_extrude(D*0.6 + 70, center = true) polygon([[2, 332], [nest + 45, 218], [nest + 45, 230], [2, 344]]); }
}
a = atan(zf/(run*0.6)); translate([x0 - ply, 0, zf]) rotate([0, -a, 0]) { piece("ramp", "wood", "#d9b382") translate([-zf/sin(a)/2, 0, -11]) cube([zf/sin(a) - 30, 240, 22], center = true); for (i = [1 : 7]) piece("cleat", "wood", f) translate([-i*zf/sin(a)/8, 0, 11]) cube([22, 220, 22], center = true); }
