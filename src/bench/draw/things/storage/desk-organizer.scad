// Desk organizer
// also: desk tidy, stationery organizer, desktop organizer, office organizer, desk caddy
// A box with a tall part for pens, a slot for letters, a tray for notes and a drawer for the small things.
place("desk");
width = 320;      // how wide it is
depth = 150;      // how deep it is
high = 130;       // how high the back is
low = 85;         // how high the front is
drawer = 40;      // how high the drawer is
board = 9;        // how thick the wood is
holds(3, "pens and paper", "shelf");
b = board; in = width - 2*b; di = depth - 2*b; f = -depth/2; zs = 6 + drawer + 2; wood = "#e2b877"; blue = "#3f7f8c"; x1 = -in*0.2; x2 = in*0.18; dw = in - 2;
for (s = [-1, 1]) piece("side", "plywood", wood) translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(b, center = true) offset(5) offset(-5) polygon([[f, 0], [-f, 0], [-f, high], [10, high], [-25, low], [f, low]]);
piece("bottom", "plywood", wood) translate([0, 0, 3]) cube([in, depth, 6], center = true);
piece("shelf", "plywood", wood) translate([0, 0, zs + 3]) cube([in, depth, 6], center = true);
piece("back", "plywood", wood) translate([0, depth/2 - b/2, (zs + 6 + high)/2]) cube([in, b, high - zs - 6], center = true);
piece("back rail", "plywood", wood) translate([0, depth/2 - b/2, 6 + drawer/2 + 1]) cube([in, b, drawer + 2], center = true);
for (x = [x1, x2]) piece("divider", "plywood", wood) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(6, center = true) polygon([[f, zs + 6], [-f - b, zs + 6], [-f - b, high], [10, high], [-25, low], [f, low]]);
piece("front of the pen box", "plywood", blue) translate([(-in/2 + x1 - 3)/2, f + b/2, (zs + 6 + low)/2]) cube([x1 - 3 + in/2, b, low - zs - 6], center = true);
piece("front of the paper box", "plywood", blue) translate([(in/2 + x2 + 3)/2, f + b/2, (zs + 6 + low - 12)/2]) cube([in/2 - x2 - 3, b, low - 12 - zs - 6], center = true);
for (y = [12, 42]) piece("letter board", "plywood", blue) translate([(x1 + x2)/2, y, (zs + 6 + high - 12)/2]) cube([x2 - x1 - 6, 3, high - 12 - zs - 6], center = true);
piece("envelope", "paper", "#fdfcf6") translate([(x1 + x2)/2 + 2, 27, zs + 6 + 48]) cube([x2 - x1 - 16, 2, 96], center = true);
piece("loose sticky notes", "bought", "#ffd84d") translate([(x1 + x2)/2, -36, zs + 6 + 12]) cube([min(70, x2 - x1 - 14), 62, 24], center = true);
piece("loose stack of cards", "bought", "#fbf7ea") translate([(in/2 + x2 + 3)/2, 2, zs + 6 + 14]) cube([in/2 - x2 - 14, di - 14, 28], center = true);
for (i = [0 : 4]) { c = ["#d1495b", "#edae49", "#2b2f33", "#66a182", "#8f5aa0"][i]; translate([-in/2 + 16 + (i % 3)*24, (i < 3 ? 30 : -18), zs + 6]) { piece("loose pen", "bought", c) { cylinder(d = 10, h = 128 + i*5); translate([0, 0, 128 + i*5]) cylinder(d = 6, h = 9); translate([-1.5, -8, 92 + i*5]) cube([3, 4, 38]); } } }
slides([0, -1, 0], by = depth*0.7) translate([0, f, 7]) {
  piece("drawer front", "plywood", "#e07a3f") translate([0, b/2, drawer/2]) cube([dw, b, drawer], center = true); piece("drawer bottom", "plywood", wood) translate([0, (b + depth - b - 2)/2, 1.5]) cube([dw - 12, depth - 2*b - 2, 3], center = true); piece("drawer back", "plywood", wood) translate([0, depth - b - 5, drawer/2 - 5]) cube([dw - 12, 6, drawer - 10], center = true);
  for (s = [-1, 1]) piece("drawer side", "plywood", wood) translate([s*(dw/2 - 3), depth/2 - 1, drawer/2 - 5]) cube([6, depth - 2*b - 2, drawer - 10], center = true); piece("knob", "bought", "#c9a227") translate([0, 0, drawer/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [4, 0], [3.5, 6], [9, 9], [9, 13], [0, 16]]); }
