// Cabinet
// also: cupboard, sideboard, base cabinet, storage cabinet, buffet
// A low cupboard with two panelled doors on hinges and a shelf inside that rests on pegs.
place("floor");
width = 900;      // how wide it is
height = 850;     // how high it is
depth = 420;      // how deep it is
board = 18;       // how thick the boards are
stile = 65;       // how wide the frames of the doors are
feet = 110;       // how high the feet are
holds(40, "plates and dishes", "shelf");
gap = 2.5; top = 27; inner = width - 2*board; f = -depth/2; body = height - top - feet; tall = body - board - 2*gap; dw = inner/2 - 1.5*gap; z0 = feet + board + gap;
piece("top", "wood", "#c08a4d") translate([0, -8, height - top]) linear_extrude(top) offset(8) square([width + 24, depth + 16], center = true);
for (s = [-1, 1]) piece("side", "wood", "#e8a13a") translate([s*(width - board)/2, 0, feet + body/2]) cube([board, depth, body], center = true);
piece("bottom", "plywood", "#e2c08d") translate([0, 0, feet + board/2]) cube([inner, depth, board], center = true);
piece("top rail", "wood", "#e2c08d") translate([0, depth/2 - 40, height - top - board/2]) cube([inner, 80, board], center = true);
piece("back", "plywood", "#d8b27a") translate([0, depth/2 + 3, feet + body/2]) cube([width, 6, body], center = true);
piece("shelf", "plywood", "#e2c08d") translate([0, 14, feet + body*0.52]) cube([inner - 2, depth - 34, board], center = true);
for (x = [-1, 1], y = [-0.32, 0.36]) piece("shelf peg", "hardwood", "#8f5a30") translate([x*(inner/2 - 4), y*depth, feet + body*0.52 - board/2 - 4]) rotate([0, 90, 0]) cylinder(d = 8, h = 24, center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "wood", "#8f5a30") translate([x*(width/2 - 45), y*(depth/2 - 45), 0]) hull() { translate([0, 0, feet - 1]) cube([60, 60, 2], center = true); cylinder(d = 34, h = 1); }
for (s = [-1, 1]) opens([s*inner/2, f + board/2, 0], [0, 0, 1], by = s*105) translate([s*(dw/2 + gap/2), f + board/2, z0]) {
  for (x = [-1, 1]) piece("door stile", "wood", "#e8a13a") translate([x*(dw - stile)/2, 0, tall/2]) cube([stile, board, tall], center = true);
  for (z = [stile/2, tall - stile/2]) piece("door rail", "wood", "#e8a13a") translate([0, 0, z]) cube([dw - 2*stile, board, stile], center = true);
  piece("door panel", "plywood", "#f3c56e") translate([0, 3, tall/2]) cube([dw - 2*stile, 6, tall - 2*stile], center = true);
  piece("knob", "bought", "#f4f1ea") translate([-s*(dw/2 - stile/2), -board/2, tall*0.62]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [8, 0], [7, 10], [17, 16], [18, 23], [12, 30], [0, 31]]);
}
