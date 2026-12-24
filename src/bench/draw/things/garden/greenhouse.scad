// Greenhouse
// also: glasshouse, garden greenhouse, hothouse, polytunnel, plant house
// A timber frame with a clear sheet in every gap. The sun warms it, so plants start early. A window in the roof lets out the heat.
place("outside");
width = 1900;     // how wide it is
length = 2500;    // how long it is
wall = 1500;      // how high the side walls are
pitch = 30;       // how steep the roof is, degrees
bays = 4;         // how many clear sheets there are along each side
door = 720;       // how wide the door is
st = 47;          // how thick the frame is
w = width/2; l = length/2; tp = tan(pitch); xi = w - st; xe = w + 45; step = (length - st)/bays; gap = step - st; d2 = door/2 + st; g = "#6f9a80"; clear = "#cdeaf2"; vent = 520;
function U(x) = wall + (xi - x)*tp;            // the underside of the rafters
function T(x) = U(x) + st/cos(pitch);          // their top
dh = U(d2) - st - 40; u0 = (11 + 19*sin(pitch))/cos(pitch) + 1; u1 = xe/cos(pitch); k = floor(bays/2);
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module on_roof(s) translate([0, 0, T(0)]) rotate([0, s*pitch, 0]) children();
for (s = [-1, 1]) { for (z = [st/2, wall - st/2]) piece(z < st ? "side sill" : "wall plate", "wood", g) translate([s*(w - st/2), 0, z]) cube([st, length, st], center = true);
  for (i = [0 : bays]) { y = -l + st/2 + i*step; piece("side post", "wood", g) translate([s*(w - st/2), y, wall/2]) cube([st, st, wall - 2*st], center = true);
    piece("rafter", "wood", g) translate([0, y, 0]) flat(st) polygon([[s*11, U(11)], [s*xi, wall], [s*w, wall], [s*w, U(w)], [s*xe, U(xe)], [s*xe, T(xe)], [s*11, T(11)]]); }
  for (i = [0 : bays - 1]) { y = -l + st + gap/2 + i*step; a = s < 0 && i == k ? vent - 30 : u0;
    piece("side pane", "clear plastic", clear) translate([s*(w - st/2), y, wall/2]) cube([5, gap, wall - 2*st], center = true);
    on_roof(s) piece("roof pane", "clear plastic", clear) translate([s*(a + u1)/2, y, -14]) cube([u1 - a, gap, 10], center = true); }
}
piece("ridge", "wood", g) translate([0, 0, (T(11) + U(11))/2]) cube([22, length, T(11) - U(11)], center = true);
for (e = [-1, 1]) translate([0, e*(l - st/2), 0]) {
  for (s = [-1, 1]) { piece("end sill", "wood", g) translate([s*(xi + d2)/2, 0, st/2]) cube([xi - d2, st, st], center = true);
    piece("door post", "wood", g) flat(st) polygon([[s*door/2, 0], [s*d2, 0], [s*d2, U(d2)], [s*door/2, U(door/2)]]);
    piece("end pane", "clear plastic", clear) flat(5) polygon([[s*d2, st], [s*xi, st], [s*xi, wall], [s*d2, U(d2)]]); }
  piece("door head", "wood", g) translate([0, 0, dh + st/2]) cube([door, st, st], center = true);
  piece("gable pane", "clear plastic", clear) flat(5) polygon([[-door/2, dh + st], [door/2, dh + st], [door/2, U(door/2)], [11, U(11)], [-11, U(11)], [-door/2, U(door/2)]]);
}
piece("back rail", "wood", g) translate([0, l - st/2, st/2]) cube([door, st, st], center = true);
piece("back pane", "clear plastic", clear) translate([0, l - st/2, (dh + st)/2]) cube([door, 5, dh - st], center = true);
opens([-door/2, -l, 0], [0, 0, 1], by = -100) translate([0, -l + 11, 0]) { m = door/2 - 4;
  for (s = [-1, 1]) piece("door side", "wood", "#e4a93c") translate([s*(m - 37.5), 0, dh/2]) cube([75, 22, dh - 20], center = true);
  for (z = [55, dh*0.42, dh - 55]) piece("door rail", "wood", "#e4a93c") translate([0, 0, z]) cube([2*m - 150, 22, 90], center = true);
  for (q = [[100, dh*0.42 - 45], [dh*0.42 + 45, dh - 100]]) piece("door pane", "clear plastic", clear) translate([0, 0, (q[0] + q[1])/2]) cube([2*m - 150, 5, q[1] - q[0]], center = true);
  piece("door handle", "bought", "#2b2d30") translate([m - 37, -11, dh*0.5]) { for (z = [-50, 50]) translate([0, -12, z]) cube([12, 24, 12], center = true); translate([0, -28, 0]) cube([12, 8, 130], center = true); }
}
on_roof(-1) opens([-u0, 0, 3], [0, 1, 0], by = 35) translate([-(u0 + vent)/2, -l + st + gap/2 + k*step, 0]) { piece("roof window", "clear plastic", "#a9d6e6") translate([0, 0, 3.5]) cube([vent - u0, step + st - 8, 5], center = true);
  for (y = [-1, 1]) piece("window batten", "wood", "#e4a93c") translate([0, y*(step/2 + 2), 17]) cube([vent - u0, 47, 22], center = true); }
