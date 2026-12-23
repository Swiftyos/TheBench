// Hamster cage
// also: hamster house, mouse cage, gerbil cage, hamster habitat
// A long box with a clear front, deep bedding to dig in, a wheel, a ladder up to a shelf, and a mesh lid that lets in air.
place("desk");
width = 900;      // how wide it is
depth = 420;      // how deep it is
height = 440;     // how high it is
wheel = 230;      // how big the wheel is
bedding = 90;     // how deep the bedding is
board = 12;       // how thick the boards are
rungs = 6;        // how many rungs the ladder has
in = width - 2*board; dp = depth - board - 5; ym = (5 - board)/2 + board/2; wx = width*0.2; wz = board + bedding + wheel/2 + 14; sz = height*0.62; sx = -in/2 + 130; w = "#d9b382";
module face(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v)); }
piece("floor", "plywood", w) translate([0, 0, board/2]) cube([width, depth, board], center = true);
piece("back", "plywood", w) translate([0, (depth - board)/2, board + (height - board)/2]) cube([width, board, height - board], center = true);
for (s = [-1, 1]) piece("side", "plywood", w) translate([s*(width - board)/2, -board/2, board + (height - board)/2]) cube([board, depth - board, height - board], center = true);
piece("clear front", "clear plastic", "#dcf0f6") translate([0, -depth/2 + 2.5, board + (height - board)/2]) cube([in, 5, height - board], center = true);
piece("bedding", "bought", "#e3c98f") translate([0, (5 - board)/2, board + bedding/2]) cube([in, dp, bedding], center = true);
piece("shelf", "plywood", "#c79a63") translate([sx, (depth - board)/2 - 110 - board/2, sz]) cube([260, 220, 9], center = true);
piece("little house", "wood", "#d9534f") translate([sx, depth/2 - board - 90, sz + 4.5]) difference() { face(130) polygon([[-70, 0], [70, 0], [70, 60], [0, 110], [-70, 60]]); translate([0, -20, 0]) face(130) { translate([-30, -1]) square([60, 30]); translate([0, 29]) circle(d = 60); } }
piece("ladder", "wood", "#c79a63") { for (y = [-1, 1]) line([sx + 330, depth/2 - board - 110 + y*35, board + bedding - 8], [sx + 128, depth/2 - board - 110 + y*35, sz + 8], 12); for (i = [1 : rungs]) { t = i/(rungs + 1); translate([sx + 330 - 202*t, depth/2 - board - 110, board + bedding - 8 + t*(sz + 16 - board - bedding)]) rotate([90, 0, 0]) cylinder(d = 8, h = 70, center = true); } }
for (s = [-1, 1]) piece("wheel stand", "wood", "#8a5a34") translate([wx, s*62, 0]) face(12) difference() { polygon([[-80, board + bedding - 30], [80, board + bedding - 30], [16, wz + 16], [-16, wz + 16]]); translate([0, wz]) circle(d = 8); }
turns([wx, 0, wz], [0, 1, 0]) { piece("axle", "steel", "#8d9298") translate([wx, 0, wz]) rotate([90, 0, 0]) cylinder(d = 8, h = 142, center = true);
  piece("wheel", "printed plastic", "#3f8fb5") translate([wx, 0, wz]) rotate([90, 0, 0]) { difference() { cylinder(d = wheel, h = 90, center = true); cylinder(d = wheel - 8, h = 100, center = true); } for (a = [0 : 60 : 300]) rotate(a) translate([0, 0, -44]) translate([8, -5, 0]) cube([wheel/2 - 10, 10, 4]); difference() { translate([0, 0, 0]) cylinder(d = 26, h = 90, center = true); cylinder(d = 8, h = 200, center = true); } } }
piece("lid frame", "wood", "#c79a63") translate([0, 0, height]) linear_extrude(18) difference() { square([width, depth], center = true); square([width - 80, depth - 80], center = true); }
piece("lid netting", "steel", "#8d9298") translate([0, 0, height + 18]) linear_extrude(3) intersection() { square([width - 40, depth - 40], center = true); union() { for (i = [-10 : 10]) translate([i*(width - 43)/20, 0]) square([3, depth], center = true); for (i = [-5 : 5]) translate([0, i*(depth - 43)/10]) square([width, 3], center = true); } }
