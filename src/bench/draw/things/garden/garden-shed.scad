// Garden shed
// also: tool shed, storage shed, garden hut, wooden shed, bike shed
// A timber frame on a floor with joists, covered with grooved plywood and a felt roof. The boards of the door are held by ledges and a brace.
place("outside");
width = 1900;     // how wide it is
depth = 2400;     // how deep it is
wall = 1800;      // how high the walls are
pitch = 24;       // how steep the roof is, degrees
bays = 4;         // how many gaps there are between the studs along each side
door = 800;       // how wide the door is
eaves = 130;      // how far the roof sticks out
W = width; D = depth; st = 47; sd = 75; ply = 12; fz = 193; z1 = fz + wall; tp = tan(pitch); xi = W/2 - sd; step = (D - st)/bays; dh = min(wall - 60, 1720); xe = W/2 + eaves; f = "#8a6a45"; c = "#5d8a7a"; hx = door/2 + 20;
function U(x) = z1 + (xi - x)*tp;                 // the underside of the rafters
function T(x) = U(x) + sd/cos(pitch);             // their top
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module grooved(w) difference() { translate([-w/2, 0]) square([w, ply]); for (x = [-floor(w/250) : floor(w/250)]) translate([x*120 - 4, -1]) square([8, 5]); }
for (x = [-1, 0, 1]) piece("skid", "wood", f) translate([x*(W/2 - 50), 0, 37.5]) cube([100, D, 75], center = true);
for (i = [0 : 5]) piece("joist", "wood", f) translate([0, (i - 2.5)*(D - st)/5, 125]) cube([W, st, 100], center = true);
for (s = [-1, 1]) piece("floor sheet", "plywood", "#c9a56b") translate([s*W/4, 0, 184]) cube([W/2, D, 18], center = true);
for (s = [-1, 1], z = [fz + st/2, z1 - st/2]) piece(z < z1 - 50 ? "bottom plate" : "top plate", "wood", f) translate([s*(W - sd)/2, 0, z]) cube([sd, D, st], center = true);
for (s = [-1, 1], i = [0 : bays]) { y = -D/2 + st/2 + i*step; piece("stud", "wood", f) translate([s*(W - sd)/2, y, fz + wall/2]) cube([sd, st, wall - 2*st], center = true);
  piece("rafter", "wood", f) translate([0, y, 0]) flat(st) polygon([[s*11, U(11)], [s*xi, z1], [s*W/2, z1], [s*W/2, U(W/2)], [s*xe, U(xe)], [s*xe, T(xe)], [s*11, T(11)]]); }
piece("ridge board", "wood", f) translate([0, 0, T(11) - 75]) cube([22, D, 150], center = true);
for (s = [-1, 1]) piece("door stud", "wood", f) translate([s*(door + st)/2, -(D - sd)/2, fz + (wall - st)/2]) cube([st, sd, wall - st], center = true);
for (x = [-0.22, 0.22]) piece("back stud", "wood", f) translate([x*W, (D - sd)/2, fz + (wall - st)/2]) cube([st, sd, wall - st], center = true);
for (s = [-1, 1]) piece("end plate", "wood", f) translate([0, s*(D - sd)/2, z1 - st/2]) cube([W - 2*sd, sd, st], center = true);
for (a = [0, 180], s = [-1, 1]) rotate(a) piece(a == 0 ? "front sheet" : "back sheet", "plywood", c) difference() { intersection() { translate([0, -D/2 - ply, 75]) linear_extrude(4000) grooved(W + 2*ply); flat(3*D) polygon([[0, 0], [s*W, 0], [s*W, T(W)], [0, T(0)]]); }
  if (a == 0) translate([0, -D/2, fz + dh/2]) cube([door, 100, dh], center = true); }
for (s = [-1, 1], h = [-1, 1]) piece("side sheet", "plywood", c) rotate(s*90) difference() { translate([0, -W/2 - ply, 75]) linear_extrude(U(W/2 + ply) - 77) intersection() { grooved(D); translate([h*D/2, 0]) square([D, 99], center = true); } translate([step*(floor(bays/2) - bays/2 + 0.5)*s, -W/2, fz + wall*0.66]) cube([step - st, 100, 420], center = true); }
for (s = [-1, 1]) rotate(s*90) translate([step*(floor(bays/2) - bays/2 + 0.5)*s, -W/2 - ply, fz + wall*0.66]) { piece("window frame", "wood", "#f1ece0") rotate([90, 0, 0]) linear_extrude(22) difference() { square([step - st + 80, 500], center = true); square([step - st - 20, 400], center = true); } piece("window pane", "clear plastic", "#cfe6ee") translate([0, 2.5, 0]) cube([step - st, 5, 420], center = true); }
for (s = [-1, 1]) { len = (xe + 10)/cos(pitch); translate([0, 0, T(0)]) rotate([0, s*pitch, 0]) translate([s*len/2, 0, 0]) { for (h = [-1, 1]) piece("roof sheet", "plywood", "#c9a56b") translate([0, h*(D + 220)/4, 6]) cube([len, (D + 220)/2, 12], center = true); piece("roofing felt", "rubber", "#4a4f55") translate([0, 0, 13.5]) cube([len, D + 224, 3], center = true); } }
opens([-hx, -D/2 - ply - 2, 0], [0, 0, 1], by = -100) translate([0, -D/2 - ply - 2, fz]) {
  for (i = [-2 : 2]) piece("door board", "wood", "#e8dcc0") translate([i*2*hx/5, -11, dh/2]) cube([2*hx/5 - 3, 22, dh], center = true);
  for (z = [0.12, 0.86]) { piece("door ledge", "wood", "#d9c79f") translate([0, 11, dh*z]) cube([door - 30, 22, 100], center = true); piece("strap hinge", "bought", "#2b2d30") translate([-hx + 160, -23.5, dh*z]) cube([320, 3, 36], center = true); }
  piece("door brace", "wood", "#d9c79f") translate([0, 11, 0]) flat(22) polygon([[-door/2 + 25, dh*0.12 + 50], [-door/2 + 130, dh*0.12 + 50], [door/2 - 25, dh*0.86 - 50], [door/2 - 130, dh*0.86 - 50]]);
  piece("door handle", "bought", "#2b2d30") translate([hx - 60, -22, dh*0.52]) { for (z = [-60, 60]) translate([0, -15, z]) cube([14, 30, 14], center = true); translate([0, -34, 0]) cube([14, 10, 150], center = true); }
}
