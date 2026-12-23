// Electric motor
// also: simple motor, model motor, DC motor model, brushed motor model, science fair motor
// Current from the battery makes the copper coil into a magnet, and the big magnet pushes it round. The split ring and the two brass brushes swap the current at each half turn, so it keeps spinning.
place("desk");
width = 260;      // how wide the base is
depth = 300;      // how long the base is
coil = 84;        // how wide the coil is
high = 96;        // how high the shaft is
magnet = 26;      // how thick the magnet is
turn = 25;        // how far the coil is turned, degrees
base = 18; zs = base + high; gap = coil/2 + 12; my = depth*0.14; len = coil + 34; red = "#d5382c"; copper = "#c9743a"; brass = "#d9a53a"; blue = "#2f6fb5";
piece("base", "wood", "#c79a63") linear_extrude(base) offset(10) square([width - 20, depth - 20], center = true);
for (s = [-1, 1]) piece(s < 0 ? "north pole" : "south pole", "bought", s < 0 ? red : blue) translate([s*(gap + magnet/2), my, zs]) cube([magnet, len, 46], center = true);
piece("magnet back", "bought", "#8d9298") translate([0, my + len/2 + magnet/2, zs]) cube([2*gap + 2*magnet, magnet, 46], center = true);
for (s = [-1, 1]) piece("magnet stand", "wood", "#8a5a33") translate([s*(gap + magnet/2), my, base]) translate([-magnet/2 - 4, -len*0.35, 0]) cube([magnet + 8, len*0.7, high - 23]);
turns([0, my, zs], [0, 1, 0]) translate([0, my, zs]) rotate([90, 0, 0]) {
  piece("shaft", "steel", "#c9ccd0") translate([0, 0, -len/2 - 4 + 8]) cylinder(d = 8, h = len + depth*0.31);
  rotate(turn) { piece("coil frame", "wood", "#e8cfa0") linear_extrude(coil*0.8, center = true) square([coil - 14, 18], center = true);
    piece("coil", "copper", copper) rotate([90, 0, 0]) linear_extrude(16, center = true) difference() { offset(6) square([coil - 12, coil*0.8 + 4], center = true); offset(2) square([coil - 24, coil*0.8 - 4], center = true); } }
  for (a = [turn, turn + 180]) piece("split ring", "brass", brass) translate([0, 0, coil*0.4 + 26]) linear_extrude(24) difference() { circle(d = 26); circle(d = 8); rotate(a) translate([-20, -20]) square([40, 21.5]); }
}
yr = my - coil*0.4 - 38;
for (s = [-1, 1]) piece("brush", "brass", brass) translate([s*14.2, yr, base]) { translate([0, 0, (high + 12)/2]) cube([2, 16, high + 12], center = true); translate([s*13, 0, 1]) cube([28, 16, 2], center = true); }
for (y = [my + len/2 - 8, -depth/2 + 34]) piece("shaft stand", "wood", "#8a5a33") translate([0, y, base]) rotate([90, 0, 0]) linear_extrude(12, center = true) polygon([[-26, 0], [26, 0], [12, high + 14], [-12, high + 14]]);
piece("battery box", "bought", "#26282c") translate([-width/2 + 46, -depth/2 + 44, base + 8]) cube([62, 58, 16], center = true);
piece("switch", "bought", red) translate([width/2 - 44, -depth/2 + 44, base + 9]) cube([30, 20, 18], center = true);
for (s = [-1, 1]) piece("wire", "bought", s < 0 ? "#26282c" : red) hull() { translate([s*36, yr, base + 3]) sphere(d = 5); translate([s*(width/2 - 50), -depth/2 + (s < 0 ? 74 : 56), base + 3]) sphere(d = 5); }
