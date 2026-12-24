// Loom
// also: table loom, weaving loom, hand loom, floor loom, weaving machine
// Half of the threads go up and half go down. Pass the shuttle through the gap, swing the beater to push the yarn tight, then swap them over.
place("desk");
width = 560;      // how wide it is
depth = 620;      // how deep it is
high = 440;       // how high the middle frame is
beam = 170;       // how high the cloth runs
threads = 26;     // how many threads there are
stripe = 26;      // how wide the coloured stripes are
gap = 24;         // how far the threads open
pine = "#e2c08d"; oak = "#b9773f"; dark = "#7a4a2a"; col = ["#d8433f", "#f4b942", "#2f8f83", "#f7efe0", "#2f5fa8"]; xs = width/2 - 22; iw = 2*xs - 44; yf = -depth/2 + 22; yb = depth/2 - 22; yh = depth*0.1; ye = -depth*0.1; tw = iw - 70; step = tw/(threads - 1); steel = "#c9ccd0"; zt = beam + 1; yo = ye + 52;
module rod(p, q, d) hull() { translate(p) sphere(d = d, $fn = 6); translate(q) sphere(d = d, $fn = 6); }
for (s = [-1, 1]) translate([s*xs, 0, 0]) {
  piece("side rail", "wood", pine) translate([-22, -depth/2, 0]) cube([44, depth, 44]);
  for (y = [yf, yb]) piece("end post", "wood", pine) translate([-22, y - 22, 44]) cube([44, 44, beam - 44 - 22]);
  piece("middle post", "wood", pine) translate([-22, yh - 22, 44]) cube([44, 44, high - 44]);
}
for (y = [yf, yb]) piece("beam", "wood", oak) translate([0, y, beam - 11]) rotate([0, 90, 0]) linear_extrude(width, center = true) offset(6) square([10, 32], center = true);
piece("top bar", "wood", oak) translate([-width/2, yh - 22, high]) cube([width, 44, 18]);
piece("cross bar", "wood", pine) for (y = [yf + 60, yb - 60]) translate([0, y, 22]) cube([iw, 44, 18], center = true);
for (y = [yf, yb]) { turns([0, y, 84], [1, 0, 0]) translate([0, y, 84]) rotate([0, 90, 0]) { piece("roller", "wood", dark) cylinder(d = 30, h = iw + 70, center = true); piece(y < 0 ? "rolled cloth" : "rolled threads", "cloth", y < 0 ? col[0] : col[3]) linear_extrude(tw + 16, center = true) difference() { circle(d = 46); circle(d = 30); }
    for (a = [0, 90]) piece("handle bar", "wood", dark) translate([0, 0, iw/2 + 39.5 + a/9.2]) rotate([90, 0, a + 30]) cylinder(d = 10, h = 110, center = true); } }
for (k = [0, 1]) { y = yh - 11 + k*22; dz = (k*2 - 1)*gap; for (z = [-86, 86]) piece("heddle bar", "wood", col[4]) translate([0, y, zt + dz + z]) cube([iw - 12, 9, 18], center = true);
  piece("heddle end", "wood", col[4]) for (s = [-1, 1]) translate([s*(iw/2 - 12), y, zt + dz]) cube([12, 9, 154], center = true);
  piece("cord", "rope", "#f7efe0") for (s = [-1, 1]) translate([s*iw*0.3, y, zt + dz + 95]) cylinder(d = 4, h = high - zt - dz - 95);
  for (i = [k : 2 : threads - 1]) piece("heddle", "bought", steel) translate([-tw/2 + i*step, y, zt + dz]) cylinder(d = 2, h = 154, center = true, $fn = 6); }
for (i = [0 : threads - 1]) let (x = -tw/2 + i*step, k = i % 2, y = yh - 11 + k*22, z = zt + (k*2 - 1)*gap) piece("thread", "yarn", col[floor(i/3) % 5]) { rod([x, yb - 16, zt], [x, y + 1.6, z], 2); rod([x, y + 1.6, z], [x, y - 1.6, z], 2); rod([x, y - 1.6, z], [x, ye - 40, zt], 2); }
n = floor((ye - 40 - yf + 6)/stripe); for (i = [0 : n - 1]) piece("woven stripe", "cloth", col[i % 5]) translate([-tw/2 - 4, ye - 40 - (i + 1)*stripe, zt - 1]) cube([tw + 8, stripe, 3]);
opens([0, yo, 40], [1, 0, 0], by = 9) { for (s = [-1, 1]) piece("beater arm", "wood", oak) translate([s*(iw/2 - 13) - 9, yo - 10, 30]) cube([18, 20, beam + 62]);
  for (z = [zt - 62, zt + 62]) piece("beater bar", "wood", oak) translate([0, yo, z]) cube([iw - 44, 20, 27], center = true);
  piece("reed", "bought", steel) for (i = [0 : threads]) translate([-tw/2 + (i - 0.5)*step, yo, zt]) cube([1.6, 8, 100], center = true); }
piece("beater pin", "steel", steel) for (s = [-1, 1]) translate([s*(iw/2 - 10), yo, 38]) rotate([0, 90, 0]) cylinder(d = 8, h = 60, center = true);
piece("shuttle", "wood", dark) translate([-tw*0.12, ye - 78, zt + 2]) rotate(8) difference() { linear_extrude(18) hull() { square([110, 30], center = true); for (s = [-1, 1]) translate([s*92, 0]) circle(d = 5); } translate([-48, -9, 5]) cube([96, 18, 30]); }
