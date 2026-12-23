// Toy truck
// also: tipper truck, dump truck, toy lorry, wooden lorry, toy dumper
// A wooden lorry on six wheels. The back tips up on its hinge and pours out the load.
place("floor");
long = 330;       // how long the truck is
wide = 112;       // how wide the truck is
wheel = 56;       // how big the wheels are
tyre = 22;        // how thick the wheels are
cab = 100;        // how high the cab is
sides = 60;       // how high the sides of the tipper are
board = 9;        // how thick the tipper's boards are
L = long/2; za = wheel/2; zt = wheel + 4; c = za + 16; cw = wide - 2*(tyre + 2); deep = long*0.28; y1 = deep - L; yellow = "#ffc62e"; red = "#e4452f"; dark = "#33373d"; b = board;
module flat(w) rotate([90, 0, 90]) linear_extrude(w, center = true) children();
/* The slope of the windscreen, from its bottom to its top. */
p = [-L, zt + cab*0.5]; q = [-L + cab*0.24, zt + cab]; d = (q - p)/norm(q - p); n = [-d[1], d[0]];
rows = [-L + deep*0.5, L - wheel*1.66, L - wheel*0.6];
piece("chassis", "hardwood", "#8a5a34") { translate([0, 0, zt - c/2]) cube([cw, long, c], center = true); hole(9, [for (y = rows) [y, za]], from = "left"); }
piece("cab", "wood", red) { flat(wide) { polygon([[-L, zt], p, q, [y1, zt + cab], [y1, zt]]); fillet(7); cut() { polygon([p + [cab*0.2, 6], q + [cab*0.09, -14], [y1 - 14, zt + cab - 14], [y1 - 14, p[1] + 6]]); fillet(6); } } fillet(6, "left outline, right outline"); }
piece("windscreen", "clear plastic", "#a5d8ee") flat(wide - 26) polygon([p + d*9, q - d*9, q - d*9 + n*3, p + d*9 + n*3]);
piece("driver", "wood", "#2f7fd1") translate([0, y1 - deep*0.36, p[1] + 6]) { cylinder(d = 22, h = cab*0.12); translate([0, 0, cab*0.18]) sphere(d = 20); }
piece("grille", "plywood", dark) translate([0, -L - 1.5, zt + cab*0.24]) { cube([wide*0.42, 3, cab*0.26], center = true); for (i = [-1 : 1]) cut() translate([0, 0, i*cab*0.075]) cube([wide*0.34, 9, 4], center = true); }
for (s = [-1, 1]) piece("headlight", "wood", yellow) translate([s*wide*0.36, -L, zt + cab*0.24]) rotate([90, 0, 0]) { cylinder(d = 17, h = 6); fillet(2, "top outline"); }
piece("bumper", "wood", "#d5dbe1") translate([0, -L - 7, zt - 12]) { cube([wide, 14, 18], center = true); fillet(5, "front"); }
piece("exhaust pipe", "wood", "#d5dbe1") translate([wide*0.36, y1 + 6, zt]) cylinder(d = 12, h = cab + 22);
/* The tipper swings up from the back edge of the chassis. */
y2 = y1 + 14; t = L - y2; zb = zt + b;
opens([0, L, zt], [-1, 0, 0], by = 48) {
  piece("tipper floor", "plywood", yellow) translate([0, y2 + t/2, zt + b/2]) cube([wide, t, b], center = true);
  for (s = [-1, 1]) piece("tipper side", "plywood", yellow) translate([s*(wide - b)/2, 0, 0]) flat(b) { polygon([[y2, zb], [y2, zb + sides + 12], [y2 + t*0.24, zb + sides], [L, zb + sides*0.86], [L, zb]]); fillet(5); }
  piece("tipper front", "plywood", yellow) translate([0, y2 + b/2, zb + sides/2 + 3]) cube([wide - 2*b, b, sides + 6], center = true);
  piece("tailgate", "plywood", red) translate([0, L - b/2 - 4, zb + sides*0.42]) cube([wide - 2*b, b, sides*0.84], center = true);
  for (i = [0 : 2]) piece("ball", "wood", ["#4db6e2", "#37b36b", "#ef6fa0"][i]) translate([(i%2 - 0.5)*wide*0.26, y2 + b + t*(0.2 + i*0.24), zb + 20]) sphere(d = 40);
}
for (y = rows) turns([0, y, za], [1, 0, 0]) translate([0, y, za]) rotate([0, 90, 0]) {
  piece("axle", "wood", "#d9b382") cylinder(d = 8, h = wide - 2, center = true);
  for (s = [-1, 1]) { piece("wheel", "hardwood", dark) translate([0, 0, s*(wide/2 - 1 - tyre/2)]) { cylinder(d = wheel, h = tyre, center = true); fillet(4, "outline"); hole(8); }
    piece("hub cap", "plywood", yellow) translate([0, 0, s*(wide/2 + 1)]) cylinder(d = wheel*0.4, h = 4, center = true); }
}
