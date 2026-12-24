// Wardrobe
// also: closet, armoire, clothes cupboard, clothes cabinet
// A tall cupboard for clothes: a rail to hang them on, a shelf above it, a wide drawer below and two panelled doors.
place("floor");
width = 1000;     // how wide it is
height = 1950;    // how high it is
depth = 580;      // how deep it is
board = 18;       // how thick the boards are
drawer = 200;     // how high the drawer is
plinth = 80;      // how high the bottom is off the ground
holds(40, "clothes", "hanging rail");
gap = 3; inner = width - 2*board; f = -depth/2; low = plinth + board; mid = low + drawer + 2*gap; roof = height - board; tall = roof - mid - board - 2*gap; dw = inner/2 - 1.5*gap; st = 80; bd = depth - board - 40;
for (s = [-1, 1]) piece("side", "wood", "#dfe6e1") translate([s*(width - board)/2, 0, roof/2]) cube([board, depth, roof], center = true);
piece("top", "wood", "#b97f45") translate([0, -10, roof]) linear_extrude(board) offset(6) square([width + 28, depth + 8], center = true);
piece("bottom", "plywood", "#e2c08d") translate([0, 0, plinth + board/2]) cube([inner, depth, board], center = true);
piece("floor of the cupboard", "plywood", "#e2c08d") translate([0, 0, mid + board/2]) cube([inner, depth, board], center = true);
piece("top shelf", "plywood", "#e2c08d") translate([0, 20, roof - 300]) cube([inner, depth - 40, board], center = true);
piece("plinth", "wood", "#dfe6e1") translate([0, f + 30, plinth/2]) cube([inner, board, plinth], center = true);
piece("back", "plywood", "#d8b27a") translate([0, depth/2 + 3, (roof + plinth)/2]) cube([width, 6, roof - plinth], center = true);
piece("hanging rail", "steel", "#b9bcc0") translate([0, 20, roof - 380]) rotate([0, 90, 0]) cylinder(d = 25, h = inner + 16, center = true);
for (s = [-1, 1]) opens([s*inner/2, f + board/2, 0], [0, 0, 1], by = s*100) translate([s*(dw/2 + gap/2), f + board/2, mid + board + gap]) {
  for (x = [-1, 1]) piece("door stile", "wood", "#dfe6e1") translate([x*(dw - st)/2, 0, tall/2]) cube([st, board, tall], center = true);
  for (z = [st/2, tall*0.36, tall - st/2]) piece("door rail", "wood", "#dfe6e1") translate([0, 0, z]) cube([dw - 2*st, board, st], center = true);
  piece("lower panel", "plywood", "#8fb0a3") translate([0, 3, (st + tall*0.36 - st/2)/2]) cube([dw - 2*st, 6, tall*0.36 - 1.5*st], center = true);
  piece("upper panel", "plywood", "#8fb0a3") translate([0, 3, (tall*0.36 + st/2 + tall - st)/2]) cube([dw - 2*st, 6, tall*0.64 - 1.5*st], center = true);
  piece("handle", "bought", "#c9a227") translate([-s*(dw/2 - st/2), -board/2, tall*0.45]) { translate([0, -22, 0]) cylinder(d = 11, h = 150, center = true); for (z = [-55, 55]) translate([0, 0, z]) rotate([90, 0, 0]) cylinder(d = 8, h = 22); }
}
slides([0, -1, 0], by = bd*0.7) translate([0, f, low + gap]) {
  piece("drawer front", "wood", "#8fb0a3") translate([-inner/2 + gap, 0, 0]) cube([inner - 2*gap, board, drawer]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(inner/2 - gap - 6) - 6, board, 0]) cube([12, bd, drawer - 30]);
  piece("drawer back", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, board + bd - 12, 0]) cube([inner - 2*gap - 24, 12, drawer - 30]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-inner/2 + gap + 12, board, 3]) cube([inner - 2*gap - 24, bd - 12, 9]);
  for (s = [-1, 1]) piece("knob", "bought", "#c9a227") translate([s*inner*0.28, 0, drawer/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [7, 0], [7, 12], [16, 17], [16, 24], [0, 28]]);
}
piece("wall strap", "steel", "#8a8d90") translate([0, depth/2 - 14, height]) linear_extrude(2) difference() { hull() for (s = [-1, 1]) translate([0, s*18]) circle(d = 22); for (s = [-1, 1]) translate([0, s*18]) circle(d = 5); }
