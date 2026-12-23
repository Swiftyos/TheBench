// Dog bowl stand
// also: raised dog bowls, pet feeding station, elevated dog feeder, cat bowl stand
// Two steel bowls sit in holes in a low table, so a big dog needn't stoop. They lift out to be washed.
place("floor");
width = 560;      // how wide it is
depth = 280;      // how deep it is
height = 230;     // how high the top is
bowl = 190;       // how wide the bowls are
board = 18;       // how thick the wood is
deep = 65;        // how deep the bowls are
in = width - 2*board - 40; bx = width/4 - 6; r = bowl/2;
module paw() { scale([1.15, 0.95]) circle(d = 42); for (p = [[-29, 21], [-11, 36], [11, 36], [29, 21]]) translate(p) scale([0.8, 1]) circle(d = 18); }
piece("top", "wood", "#c79a63") translate([0, 0, height - board]) linear_extrude(board) difference() { offset(20) square([width - 40, depth - 40], center = true); for (s = [-1, 1]) translate([s*bx, 0]) circle(d = bowl); }
for (s = [-1, 1]) piece("side", "wood", "#4f7f8f") translate([s*(width/2 - 20 - board/2), 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { translate([-depth/2 + 15, 0]) square([depth - 30, height - board]); scale([1, 0.7]) circle(d = depth*0.5); }
for (s = [-1, 1]) piece(s < 0 ? "front rail" : "back rail", "wood", "#4f7f8f") translate([0, s*(depth/2 - 15 - board/2), height - board - 45]) rotate([90, 0, 0]) linear_extrude(board, center = true) difference() { square([in, 90], center = true); if (s < 0) translate([0, -8]) paw(); }
for (s = [-1, 1]) piece("steel bowl", "bought", "#c9ced3") translate([s*bx, 0, height]) rotate_extrude() polygon([[0, -deep], [r*0.72, -deep], [r*0.9, -deep*0.6], [r - 2, 0], [r + 11, 0], [r + 11, 2], [r - 3.5, 2], [r*0.9 - 2, -deep*0.6], [r*0.72 - 2, 2 - deep], [0, 2 - deep]]);
