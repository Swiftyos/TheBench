// Desk
// also: writing desk, computer desk, work desk, study desk, office desk
// A desk with drawers down one side, a panel leg on the other, and a hole at the back of the top for the cables.
place("floor");
width = 1250;     // how wide it is
depth = 600;      // how deep it is
height = 740;     // how high the top is
board = 18;       // how thick the boards are
drawers = 3;      // how many drawers there are
unit = 400;       // how wide the drawer unit is
top = 27;         // how thick the top is
holds(50, "a computer and books", "top");
under = height - top; gap = 2.5; d = depth - 40; ux = width/2 - 20 - unit/2; inner = unit - 2*board; plinth = 60;
fh = (under - plinth - board - gap)/drawers - gap; bd = d - board - 30;
piece("top", "wood", "#d8a869") translate([0, 0, under]) difference() { linear_extrude(top) offset(12) square([width - 24, depth - 24], center = true); translate([-width*0.32, depth/2 - 70, -1]) cylinder(d = 60, h = top + 2); }
piece("cable ring", "printed plastic", "#2b2e33") translate([-width*0.32, depth/2 - 70, under]) difference() { union() { cylinder(d = 60, h = top); translate([0, 0, top]) cylinder(d = 74, h = 2.5); } translate([0, 0, -1]) cylinder(d = 50, h = top + 5); }
piece("panel leg", "plywood", "#f1ece0") translate([-width/2 + 20 + board/2, 0, under/2]) difference() { cube([board, d, under], center = true); translate([0, 0, -under/2]) rotate([0, 90, 0]) scale([0.3, 1, 1]) cylinder(d = d*0.72, h = board + 2, center = true); }
for (s = [-1, 1]) piece("unit side", "plywood", "#f1ece0") translate([ux + s*(unit - board)/2, 0, under/2]) cube([board, d, under], center = true);
piece("unit bottom", "plywood", "#f1ece0") translate([ux, 0, plinth + board/2]) cube([inner, d, board], center = true);
piece("unit back", "plywood", "#e5dcc8") translate([ux, d/2 - 3, (under + plinth + board)/2]) cube([inner, 6, under - plinth - board], center = true);
piece("unit plinth", "plywood", "#f1ece0") translate([ux, -d/2 + 40, plinth/2]) cube([inner, board, plinth], center = true);
piece("back panel", "plywood", "#e5dcc8") translate([-unit/2 + board/2, d/2 - 30, under - 190]) cube([width - 40 - unit - board, board, 380], center = true);
for (i = [0 : drawers - 1]) translate([ux, 0, plinth + board + gap + i*(fh + gap)]) slides([0, -1, 0], by = bd*0.75) {
  piece("drawer front", "wood", "#2f7f86") translate([-inner/2 + gap, -d/2, 0]) cube([inner - 2*gap, board, fh]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(inner/2 - gap - 6) - 6, -d/2 + board, 6]) cube([12, bd, fh - 30]);
  piece("drawer back", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, -d/2 + board + bd - 12, 6]) cube([inner - 2*gap - 24, 12, fh - 30]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, -d/2 + board, 10]) cube([inner - 2*gap - 24, bd - 12, 6]);
  piece("handle", "bought", "#c9a227") translate([0, -d/2, fh - 32]) { translate([-55, -22, -5]) cube([110, 6, 10]); for (s = [-1, 1]) translate([s*45, -17, 0]) rotate([-90, 0, 0]) cylinder(d = 8, h = 17); }
}
