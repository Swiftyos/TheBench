// Squirrel feeder
// also: squirrel feeding box, squirrel box, nut feeder
// A squirrel sits on the front board, sees the nuts through the clear front and learns to lift the lid with its nose.
place("wall");
width = 220;      // how wide it is
deep = 190;       // how deep the box is
height = 180;     // how high the front of the box is
porch = 150;      // how far the board to sit on sticks out
board = 22;       // how thick the wood is
slope = 55;       // how much the lid drops to the front
in = width - 2*board; yb = deep/2; yf = -deep/2; hb = height + slope; tilt = atan(slope/deep); g = "#c79a63"; tail = [[16, -20], [31, -10], [36, 10], [31, 30], [20, 42], [27, 53]];
module blob(p, q, r) hull() { translate(p) circle(r = r); translate(q) circle(r = r); }
piece("back", "wood", g) translate([0, yb + board/2, 0]) rotate([90, 0, 0]) linear_extrude(board, center = true) difference() { translate([-width/2, -40]) square([width, hb + 210]); for (z = [-22, hb + 150]) translate([0, z]) circle(d = 8); }
piece("floor", "wood", g) translate([0, yb - (deep + porch)/2, board/2]) cube([width, deep + porch, board], center = true);
for (s = [-1, 1]) piece("side", "wood", "#4f8a5b") translate([s*(width - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[yf, board], [yb, board], [yb, hb], [yf, height]]);
piece("clear front", "clear plastic", "#d7eef5") translate([0, yf + 10, board + height*0.32]) cube([in, 5, height*0.64], center = true);
opens([0, yb - 4, hb], [1, 0, 0], by = -75) piece("lid", "wood", "#c0392b") translate([0, yb - 1, hb]) rotate([tilt, 0, 0]) translate([-width/2 - 14, -(deep + 26)/cos(tilt), 1]) cube([width + 28, (deep + 26)/cos(tilt), board]);
piece("nuts", "bought", "#a8703a") translate([0, 0, board]) intersection() { union() { for (x = [-3 : 3], y = [-2 : 2]) translate([x*in/7 + (y % 2)*4, y*(deep - 30)/5 + 6, 13 + 5*((x*x + y) % 2)]) sphere(d = 30, $fn = 8); translate([0, 6, 6]) cube([in - 6, deep - 34, 12], center = true); for (x = [-2 : 2], y = [-1 : 1]) translate([x*in/6, y*(deep - 60)/3 + 8, 34]) sphere(d = 30, $fn = 8); } translate([0, 6, 50]) cube([in - 1, deep - 16, 100], center = true); }
piece("squirrel sign", "plywood", "#6b3f22") translate([12, yb, hb + 84]) rotate([90, 0, 0]) linear_extrude(6) { blob([0, 4], [2, -10], 16); translate([8, -14]) circle(r = 13); translate([-12, 28]) scale([1.2, 1]) circle(r = 11); translate([-23, 25]) circle(r = 5); polygon([[-13, 36], [-3, 34], [-5, 50]]); blob([-8, 8], [-24, 9], 3.5); translate([-14, -30]) square([32, 6]); for (i = [0 : len(tail) - 2]) blob(tail[i], tail[i + 1], 9); }
