// Nightstand
// also: bedside table, night table, bedside cabinet, bedside drawer
// A small table for beside the bed, with a drawer for odds and ends and an open shelf for books.
place("floor");
width = 440;          // how wide it is
depth = 380;          // how deep it is
height = 560;         // how high the top is
leg = 34;             // how thick the legs are
board = 18;           // how thick the boards are
drawer_height = 130;  // how high the drawer is
shelf = 170;          // how high the shelf is off the floor
holds(15, "a lamp and books", "top");
gap = 2.5; under = height - board; inner = width - 2*leg; box = drawer_height + 2*gap; floor_z = under - box - board; ly = depth/2 - leg/2; lx = width/2 - leg/2; bd = depth - leg - 30;
piece("top", "wood", "#b97f45") translate([0, 0, under]) linear_extrude(board) offset(14) square([width + 6, depth + 6], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "wood", "#7fa08f") translate([x*lx, y*ly, 0]) { translate([-leg/2, -leg/2, floor_z]) cube([leg, leg, under - floor_z]); hull() { translate([-leg/2, -leg/2, floor_z - 1]) cube([leg, leg, 1]); translate([-leg*0.3, -leg*0.3, 0]) cube([leg*0.6, leg*0.6, 1]); } }
for (x = [-1, 1]) piece("side panel", "wood", "#7fa08f") translate([x*(width/2 - 6 - board/2), 0, floor_z + (under - floor_z)/2]) cube([board, depth - 2*leg, under - floor_z], center = true);
piece("back panel", "plywood", "#7fa08f") translate([0, depth/2 - 6 - 6, floor_z + (under - floor_z)/2]) cube([inner, 12, under - floor_z], center = true);
piece("drawer floor", "plywood", "#d8b27a") translate([0, -9, floor_z + board/2]) cube([inner, depth - 18, board], center = true);
for (y = [-1, 1]) piece("shelf rail", "wood", "#7fa08f") translate([0, y*ly, shelf - 32]) cube([2*lx - leg*0.6, 18, 36], center = true);
piece("shelf", "wood", "#b97f45") translate([0, 0, shelf - 14 + board/2]) cube([inner - 6, depth - 4, board], center = true);
translate([0, -depth/2 + 4, floor_z + board + gap]) slides([0, -1, 0], by = bd*0.7) {
  piece("drawer front", "wood", "#e9dfc8") translate([-inner/2 + gap, 0, 0]) cube([inner - 2*gap, board, drawer_height]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(inner/2 - gap - 6) - 6, board, 5]) cube([12, bd, drawer_height - 25]);
  piece("drawer back", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, board + bd - 12, 5]) cube([inner - 2*gap - 24, 12, drawer_height - 25]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, board, 8]) cube([inner - 2*gap - 24, bd - 12, 6]);
  piece("knob", "bought", "#c9a227") translate([0, 0, drawer_height/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [6, 0], [6, 10], [15, 16], [15, 22], [10, 26], [0, 27]]);
}
