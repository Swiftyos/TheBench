// Jewelry box
// also: jewellery box, ring box, trinket box, jewelry case, vanity box
// A box with a felt-lined tray for rings and chains, a mirror inside the lid, and a drawer underneath. It's drawn open.
place("desk");
width = 280;      // how wide it is
depth = 190;      // how deep it is
tray = 62;        // how deep the tray is
drawer = 50;      // how high the drawer is
board = 9;        // how thick the wood is
open = 100;       // how far the lid opens, degrees
holds(2, "rings and necklaces", "tray floor");
b = board; ply = 6; foot = 12; f = -depth/2; in = width - 2*b; zd = foot + ply; zt = zd + drawer + 3; top = zt + ply + tray; wood = "#8a4b2d"; pale = "#c98f52"; felt = "#8f2f4f"; dw = in - 2; lt = 22;
for (x = [-1, 1], y = [-1, 1]) piece("foot", "hardwood", pale) translate([x*(width/2 - 18), y*(depth/2 - 18), foot/2]) cube([27, 27, foot], center = true);
piece("bottom", "plywood", wood) translate([0, 0, foot + ply/2]) cube([in, depth - 2*b, ply], center = true);
for (s = [-1, 1]) piece("side", "plywood", wood) translate([s*(width - b)/2, 0, (foot + top)/2]) cube([b, depth, top - foot], center = true);
piece("back", "plywood", wood) translate([0, depth/2 - b/2, (foot + top)/2]) cube([in, b, top - foot], center = true);
piece("front", "plywood", wood) translate([0, f + b/2, (zt + top)/2]) cube([in, b, top - zt], center = true);
piece("tray floor", "plywood", pale) translate([0, 0, zt + ply/2]) cube([in, depth - 2*b, ply], center = true);
piece("felt lining", "felt", felt) translate([0, 0, zt + ply + 1.5]) cube([in, depth - 2*b, 3], center = true);
h = tray - 14; z = zt + ply + 3 + h/2; ty = depth - 2*b; x1 = in*0.12;
piece("long divider", "plywood", pale) translate([x1, 0, z]) cube([3, ty, h], center = true); piece("cross divider", "plywood", pale) translate([(x1 - in/2)/2 - 0.75, 0, z]) cube([in/2 + x1 - 1.5, 3, h], center = true); piece("cross divider", "plywood", pale) translate([(x1 + in/2)/2 + 0.75, 0, z]) cube([in/2 - x1 - 1.5, 3, h], center = true);
n = 3; for (i = [0 : n - 1]) { y = -ty/4 + (i - (n - 1)/2)*ty/2/n; piece("ring roll", "bought", "#c4577a") translate([(x1 + in/2)/2, y, z - h/2 + ty/4/n + 2]) rotate([0, 90, 0]) cylinder(d = ty/2/n - 1, h = in/2 - x1 - 4, center = true); if (i != 1) for (k = [-1, 1]) { piece("ring", "bought", "#e6b422") translate([(x1 + in/2)/2 + k*16, y, z - h/2 + ty/4/n + 2]) rotate([0, 90, 0]) difference() { cylinder(d = ty/2/n + 3.4, h = 3, center = true); cylinder(d = ty/2/n - 0.8, h = 5, center = true); } piece("gem", "bought", k > 0 ? "#4fb3d9" : "#e0455a") translate([(x1 + in/2)/2 + k*16, y, z - h/2 + ty/2/n + 5.6]) sphere(d = 8, $fn = 8); } }
piece("bead necklace", "bought", "#f4ead2") for (a = [0 : 20 : 340]) translate([(x1 - in/2)/2 + in*0.2*cos(a), -ty/4 + ty*0.15*sin(a), z - h/2 + 4.5]) sphere(d = 9.8, $fn = 10);
piece("bangle", "bought", "#e6b422") translate([(x1 - in/2)/2, ty/4, z - h/2]) rotate_extrude() translate([min(ty*0.2, 32), 3.9]) circle(d = 8, $fn = 12);
slides([0, -1, 0], by = depth*0.7) translate([0, f, zd + 1]) {
  piece("drawer front", "plywood", pale) translate([0, b/2, drawer/2]) cube([dw, b, drawer], center = true); for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(dw/2 - 3), b + (depth - 3*b)/2, drawer/2 - 4]) cube([ply, depth - 3*b, drawer - 8], center = true);
  piece("drawer back", "plywood", "#e2c08d") translate([0, depth - 2*b - 6, drawer/2 - 4]) cube([dw - 2*ply, ply, drawer - 8], center = true); piece("drawer bottom", "plywood", "#e2c08d") translate([0, (depth - 2*b - 9 + b)/2, 1.5]) cube([dw - 2*ply, depth - 3*b - 9, 3], center = true); piece("knob", "bought", "#e6b422") translate([0, 0, drawer/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [4, 0], [3.5, 6], [9, 9], [9, 13], [0, 16]]); }
opens([0, depth/2, top], [1, 0, 0], by = open) translate([0, depth/2, top]) rotate([-open, 0, 0]) translate([0, -depth/2, 0]) { piece("lid", "plywood", wood) translate([0, 0, lt - b/2]) cube([width, depth, b], center = true); for (s = [-1, 1]) { piece("lid side", "plywood", wood) translate([s*(width - b)/2, 0, (lt - b)/2]) cube([b, depth, lt - b], center = true); piece("lid rail", "plywood", wood) translate([0, s*(depth - b)/2, (lt - b)/2]) cube([in, b, lt - b], center = true); } piece("small mirror", "mirror", "#cfe3ea") translate([0, 0, lt - b - 1.5]) cube([in - 24, depth - 2*b - 24, 3], center = true); }
