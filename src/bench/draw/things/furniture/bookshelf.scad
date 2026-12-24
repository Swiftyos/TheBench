// Bookshelf
// also: bookcase, book shelf, shelving unit
// Open shelves between two sides, with a thin back that keeps it square and a strap to the wall so it can't tip.
place("floor");
width = 800;      // how wide it is
height = 1700;    // how high it is
depth = 280;      // how deep it is
shelves = 4;      // how many shelves there are between the bottom and the top
board = 18;       // how thick the boards are
plinth = 70;      // how high the bottom is off the ground
holds(25, "books", "shelf");
inner = width - 2*board;
step = (height - plinth - 2*board)/(shelves + 1);
for (s = [-1, 1]) piece("side", "plywood", "#d8b27a") translate([s*(width - board)/2, 0, height/2]) cube([board, depth, height], center = true);
piece("bottom", "plywood", "#d8b27a") translate([0, 0, plinth + board/2]) cube([inner, depth, board], center = true);
piece("top", "plywood", "#d8b27a") translate([0, 0, height - board/2]) cube([inner, depth, board], center = true);
for (i = [1 : shelves]) piece("shelf", "plywood", "#e2c08d") translate([0, 0, plinth + board/2 + i*step]) cube([inner, depth - 6, board], center = true);
piece("plinth", "plywood", "#d8b27a") translate([0, -depth/2 + 40, plinth/2]) cube([inner, board, plinth], center = true);
piece("back", "plywood", "#c79f68") translate([0, depth/2 + 3, (height + plinth)/2]) cube([width, 6, height - plinth], center = true);
piece("wall strap", "steel", "#8a8d90") translate([0, depth/2 - 14, height]) linear_extrude(2) difference() { hull() for (s = [-1, 1]) translate([0, s*18]) circle(d = 22); for (s = [-1, 1]) translate([0, s*18]) circle(d = 5); }
