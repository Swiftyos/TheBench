// Birdhouse
// also: nest box, nesting box, bird box
// A small wooden box with a round hole for birds to nest in. One side swings up so it can be cleaned out.
place("wall");
width = 150;      // how wide the front is
depth = 170;      // how deep it is
height = 260;     // how high the back of the box is
board = 18;       // how thick the wood is
hole = 32;        // how big the entrance hole is, 32 for tits and 28 for wrens
slope = 40;       // how much the roof drops to the front
eave = 45;        // how far the roof sticks out at the front
inner = width - 2*board; front = height - slope;
piece("back", "wood", "#b98a57") translate([0, depth/2 - board/2, height/2]) cube([width, board, height], center = true);
piece("front", "wood", "#c79a63") translate([0, -depth/2 + board/2, 0]) difference() { translate([0, 0, front/2]) cube([width, board, front], center = true); translate([0, 0, front - 65]) rotate([90, 0, 0]) cylinder(d = hole, h = 3*board, center = true); }
module side_() rotate([90, 0, 90]) linear_extrude(board) polygon([[-depth/2 + board, 0], [depth/2 - board, 0], [depth/2 - board, height - slope*board/depth], [-depth/2 + board, front + slope*board/depth]]);
piece("fixed side", "wood", "#b98a57") translate([-width/2, 0, 0]) side_();
opens([width/2 - board/2, 0, front - 18], [0, 1, 0], by = -70) piece("cleaning door", "wood", "#c79a63") translate([width/2 - board, 0, 0]) side_();
piece("floor", "wood", "#b98a57") translate([0, 0, board/2]) difference() { cube([inner, depth - 2*board, board], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*inner*0.32, y*depth*0.25, 0]) cylinder(d = 7, h = board*2, center = true); }
tilt = atan(slope/depth); piece("roof", "wood", "#6f4a2c") translate([0, depth/2, height]) rotate([tilt, 0, 0]) translate([-width/2 - 15, -(depth + eave)/cos(tilt), 0]) cube([width + 30, (depth + eave)/cos(tilt), board]);
piece("hanging board", "wood", "#8a6a45") translate([0, depth/2 + board/2, height/2]) difference() { cube([60, board, height + 120], center = true); for (s = [-1, 1]) translate([0, 0, s*(height/2 + 35)]) rotate([90, 0, 0]) cylinder(d = 7, h = board*2, center = true); }
