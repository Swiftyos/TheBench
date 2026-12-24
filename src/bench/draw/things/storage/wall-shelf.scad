// Wall shelf
// also: shelf, bracket shelf, wall mounted shelf, kitchen shelf, shelf with brackets
// A board on wooden brackets, with a rail of pegs under it for cups, keys or coats.
place("wall");
width = 800;      // how wide the shelf is
depth = 220;      // how deep the shelf is
board = 20;       // how thick the shelf is
brackets = 2;     // how many brackets there are
drop = 210;       // how high the brackets are
pegs = 5;         // how many pegs there are
holds(20, "books and jars", "shelf");
at = width - 200; arm = depth - 35; pitch = (width - 90)/pegs;
piece("shelf", "wood", "#e2b877") translate([0, -depth/2, drop]) linear_extrude(board) offset(8) square([width - 16, depth - 16], center = true);
piece("back rail", "wood", "#e2b877") translate([0, -board/2, drop - 45]) cube([width - 40, board, 90], center = true);
for (i = [0 : brackets - 1]) translate([brackets < 2 ? 0 : (i/(brackets - 1) - 0.5)*at, 0, 0]) piece("bracket", "wood", "#3f7f8c") rotate([90, 0, 90]) linear_extrude(27, center = true) difference() {
  union() { translate([-40, 0]) square([40, drop]); translate([-arm, drop - 32]) square([arm, 32]); intersection() { translate([-arm + 8, 20]) square([arm - 8, drop - 20]); difference() { translate([-arm - 40, 0]) circle(r = arm + 40 + 10); translate([-arm - 40, 0]) circle(r = arm + 40 - 26); } } hull() { translate([-20, 45]) circle(d = 30); translate([-arm + 30, drop - 20]) circle(d = 30); } }
  translate([-board - 0.5, drop - 91]) square([board + 1, 92]);
}
for (i = [0 : pegs - 1]) piece("peg", "wood", "#f3d9a4") translate([(i - (pegs - 1)/2)*pitch, -board + 14, drop - 58]) rotate([100, 0, 0]) { cylinder(d = 12, h = 62); translate([0, 0, 62]) sphere(d = 22); }
