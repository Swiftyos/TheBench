// Chest of drawers
// also: dresser, bureau, tallboy, drawer unit, commode
// A tall box of drawers. Each drawer is a box of its own that runs on a shelf, and a strap at the back holds it to the wall.
place("floor");
width = 800;      // how wide it is
height = 1000;    // how high it is
depth = 460;      // how deep it is
drawers = 4;      // how many drawers there are
board = 18;       // how thick the boards are
plinth = 80;      // how high the bottom is off the ground
holds(30, "a lamp and a mirror", "top");
gap = 2.5; inner = width - 2*board; step = (height - plinth - 2*board)/drawers; fh = step - board - 2*gap; bd = depth - board - 30; low = plinth + board;
for (s = [-1, 1]) piece("side", "wood", "#efe7d6") translate([s*(width - board)/2, 0, (height - board)/2]) cube([board, depth, height - board], center = true);
piece("top", "wood", "#b97f45") translate([0, -4, height - board]) linear_extrude(board) offset(10) square([width + 14, depth + 2], center = true);
piece("bottom", "plywood", "#e2c08d") translate([0, 0, plinth + board/2]) cube([inner, depth, board], center = true);
if (drawers > 1) for (i = [1 : drawers - 1]) piece("runner shelf", "plywood", "#e2c08d") translate([0, 0, plinth + board/2 + i*step + gap]) cube([inner, depth, board], center = true);
piece("plinth", "wood", "#efe7d6") translate([0, -depth/2 + 30, plinth/2]) difference() { cube([inner, board, plinth], center = true); translate([0, 0, -plinth/2]) scale([1, 1, 0.2]) rotate([90, 0, 0]) cylinder(d = inner*0.7, h = 60, center = true); }
piece("back", "plywood", "#d8b27a") translate([0, depth/2 + 3, (height + plinth - board)/2]) cube([width, 6, height - plinth - board], center = true);
for (i = [0 : drawers - 1]) translate([0, -depth/2, low + gap + i*step + (i ? gap : 0)]) slides([0, -1, 0], by = bd*0.75) {
  piece("drawer front", "wood", "#d9a866") translate([-inner/2 + gap, 0, 0]) cube([inner - 2*gap, board, fh]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(inner/2 - gap - 6) - 6, board, 0]) cube([12, bd, fh - 25]);
  piece("drawer back", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, board + bd - 12, 0]) cube([inner - 2*gap - 24, 12, fh - 25]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, board, 3]) cube([inner - 2*gap - 24, bd - 12, 6]);
  for (s = [-1, 1]) piece("knob", "bought", "#5b3a21") translate([s*inner*0.27, 0, fh/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [8, 0], [8, 9], [17, 15], [18, 22], [12, 28], [0, 29]]);
}
piece("wall strap", "steel", "#8a8d90") translate([0, depth/2 - 14, height]) linear_extrude(2) difference() { hull() for (s = [-1, 1]) translate([0, s*18]) circle(d = 22); for (s = [-1, 1]) translate([0, s*18]) circle(d = 5); }
