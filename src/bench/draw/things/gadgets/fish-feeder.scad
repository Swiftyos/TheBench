// Fish feeder
// also: automatic fish feeder, aquarium feeder, fish food dispenser, holiday fish feeder
// It hangs on the edge of the tank. At feeding time a small motor turns the drum once, and a pinch of food falls out of the slot into the water.
place("hung");
width = 84;       // how wide the box is
height = 96;      // how high the box is
depth = 62;       // how deep the box is
drum = 74;        // how big the drum is
drum_length = 58; // how long the drum is
glass = 8;        // how thick the glass of the tank is
wall = 2.4;       // how thick the walls are
corner = 12;      // how round the corners are
w = max(width, 78); h = max(height, 90); d = max(depth, 54); D = max(drum, 56); f = -d/2; xd = -w/2; zd = h*0.55; yb = d/2; g = max(glass, 4); L = drum_length;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#2f8f8b") difference() { block(w, h, d, corner); translate([0, wall, wall]) block(w - 2*wall, h - 2*wall, d, corner - 2); front(0, h*0.68) cube([58, 26, 20], center = true); }
piece("back", "printed plastic", "#26282c") translate([0, d/2 - 1.6, wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, 3.2, corner - 2.2);
piece("display", "bought", "#bfe6ff") front(0, h*0.68) difference() { translate([0, 0, -4]) cube([57.6, 25.6, 8], center = true); translate([0, -7, -1.2]) linear_extrude(4) text("8:00", size = 14, halign = "center"); }
piece("fish sign", "printed plastic", "#ff7a3d") front(-6, h*0.3) linear_extrude(2) difference() { union() { scale([1, 0.62]) circle(d = 36, $fn = 32); polygon([[12, 0], [28, 13], [24, 0], [28, -13]]); polygon([[-4, 9], [8, 18], [10, 7]]); } translate([-10, 3]) circle(d = 4.4); }
piece("button", "bought", "#ffc53d") front(w/2 - 14, h*0.3) { translate([0, 0, -9]) cylinder(d = 9, h = 10); cylinder(d = 14, h = 3); }
turns([xd, 0, zd], [1, 0, 0]) translate([xd - 4, 0, zd]) rotate([0, -90, 0]) {
  piece("drum", "clear plastic", "#ffe3a8") difference() { cylinder(d = D, h = L, $fn = 48); translate([0, 0, 3]) cylinder(d = D - 6, h = L, $fn = 48); translate([-D/2, 0, L*0.55]) cube([16, 11, 22], center = true); }
  piece("drum cap", "printed plastic", "#ff7a3d") translate([0, 0, L]) { cylinder(d = D, h = 6, $fn = 48); translate([0, 0, -5]) difference() { cylinder(d = D - 6.4, h = 6, $fn = 48); translate([0, 0, -1]) cylinder(d = D - 12, h = 9, $fn = 48); } translate([0, 0, 6]) cube([8, D*0.6, 10], center = true); }
  piece("slot slider", "printed plastic", "#ff7a3d") translate([0, 0, L*0.55 + 8]) intersection() { difference() { cylinder(d = D + 5, h = 12, center = true, $fn = 48); cylinder(d = D, h = 40, center = true, $fn = 48); } translate([-D/2, 0, 0]) cube([30, 24, 60], center = true); }
  piece("fish food", "bought", "#c8623a") translate([0, 0, 3]) intersection() { cylinder(d = D - 6, h = L*0.8, $fn = 48); translate([-D/2, -D/2, -1]) cube([D*0.42, D, L]); } }
piece("gear motor", "bought", "#ffd23d") translate([xd + wall + 11, 0, zd]) { cube([22, 19, 50], center = true); rotate([0, -90, 0]) translate([0, 0, 8]) cylinder(d = 6, h = 3 + wall + 4 + 2.8); }
piece("microcontroller board", "bought", "#1f6f4a") translate([w/2 - wall - 4, 2, h*0.5]) cube([8, 21, 51], center = true);
piece("battery box", "bought", "#3a3f47") translate([10, d/2 - 3.2 - 8, h*0.4]) cube([31, 16, 58], center = true);
piece("tank clip", "printed plastic", "#26282c") translate([0, yb, 0]) rotate([90, 0, 90]) linear_extrude(46, center = true) polygon([[0, h*0.62], [0, h*0.62 - 9 - 40], [4, h*0.62 - 49], [4, h*0.62 - 9], [4 + g, h*0.62 - 9], [4 + g, h*0.62 - 62], [10 + g, h*0.62 - 62], [10 + g, h*0.62 - 6], [7 + g, h*0.62]]);
piece("clip screw", "bought", "#ffc53d") translate([0, yb + g + 4, h*0.62 - 48]) rotate([-90, 0, 0]) { cylinder(d = 6, h = 24); translate([0, 0, 18]) cylinder(d = 22, h = 8); }
