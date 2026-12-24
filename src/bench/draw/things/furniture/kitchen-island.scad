// Kitchen island
// also: island unit, butcher block island, kitchen counter, breakfast bar
// A worktop you can walk round, with drawers and open shelves under it, a rail for towels at the end, and an overhang to sit at.
place("floor");
width = 1400;     // how wide the worktop is
depth = 850;      // how deep the worktop is
height = 910;     // how high the worktop is
top = 40;         // how thick the worktop is
overhang = 250;   // how far the worktop sticks out at the back to sit at
drawers = 3;      // how many drawers there are
holds(80, "cooking and dishes", "worktop");
board = 18; body_w = width - 120; body_d = depth - overhang - 25; under = height - top; plinth = 90; gap = 3; f = -depth/2 + 25; b = f + body_d; mid = (f + b)/2; unit = body_w*0.45; open_w = body_w - unit - 2*board; fh = (under - plinth - board - gap)/drawers - gap; bd = body_d - board - 45; dx = body_w/2 - unit/2; iw = unit - 2*board;
piece("worktop", "hardwood", "#c98f52") translate([0, 0, under]) linear_extrude(top) offset(10) square([width - 20, depth - 20], center = true);
for (x = [-body_w/2 + board/2, body_w/2 - unit + board/2, body_w/2 - board/2]) piece("upright", "plywood", "#2f5f6f") translate([x, mid, (under + plinth)/2]) cube([board, body_d, under - plinth], center = true);
piece("floor of the left side", "plywood", "#2f5f6f") translate([-body_w/2 + board + open_w/2, mid, plinth + board/2]) cube([open_w, body_d, board], center = true);
piece("floor of the right side", "plywood", "#2f5f6f") translate([dx, mid, plinth + board/2]) cube([iw, body_d, board], center = true);
piece("shelf", "plywood", "#e2c08d") translate([-body_w/2 + board + open_w/2, mid + 10, (plinth + under)/2]) cube([open_w, body_d - 20, board], center = true);
piece("back", "plywood", "#2f5f6f") translate([0, b + 6, (under + plinth)/2]) cube([body_w, 12, under - plinth], center = true);
for (s = [-1, 1]) piece("plinth side", "plywood", "#23272b") translate([s*(body_w/2 - 60), mid + 20, plinth/2]) cube([board, body_d - 60, plinth], center = true);
for (y = [mid - body_d/2 + 60, b - 22]) piece("plinth", "plywood", "#23272b") translate([0, y, plinth/2]) cube([body_w - 120 - board, board, plinth], center = true);
for (s = [-1, 1]) piece("bracket", "wood", "#c98f52") translate([s*(body_w/2 - 60) - 10, b + 12, under]) rotate([90, 0, 90]) linear_extrude(20) polygon([[0, 0], [overhang*0.75, 0], [overhang*0.75, -25], [35, -overhang*0.75], [0, -overhang*0.75]]);
for (i = [0 : drawers - 1]) translate([dx, f, plinth + board + gap + i*(fh + gap)]) slides([0, -1, 0], by = bd*0.75) {
  piece("drawer front", "wood", "#f1ece0") translate([-iw/2 + gap, 0, 0]) cube([iw - 2*gap, board, fh]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(iw/2 - gap - 6) - 6, board, 5]) cube([12, bd, fh - 35]);
  piece("drawer back", "plywood", "#e2c08d") translate([-iw/2 + gap + 12, board + bd - 12, 5]) cube([iw - 2*gap - 24, 12, fh - 35]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-iw/2 + gap + 12, board, 8]) cube([iw - 2*gap - 24, bd - 12, 9]);
  piece("handle", "bought", "#c9a227") translate([0, 0, fh - 45]) { translate([0, -24, 0]) rotate([0, 90, 0]) cylinder(d = 11, h = 170, center = true); for (x = [-65, 65]) translate([x, 0, 0]) rotate([90, 0, 0]) cylinder(d = 9, h = 24); }
}
piece("towel rail", "bought", "#c9a227") translate([-body_w/2, mid, under - 130]) { translate([-38, 0, 0]) rotate([90, 0, 0]) cylinder(d = 14, h = body_d*0.7, center = true); for (y = [-1, 1]) translate([0, y*body_d*0.3, 0]) rotate([0, -90, 0]) cylinder(d = 10, h = 38); }
