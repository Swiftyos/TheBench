// Checkers
// also: draughts, draughts board, checkerboard, checkers set
// A board of 64 squares and 24 round wooden men, red against black. They move over the dark squares and jump over each other.
place("desk");
square_ = 45;     // how wide the squares are
man = 36;         // how wide each man is
high = 9;         // how thick each man is
frame = 24;       // how wide the frame is
board = 18;       // how thick the board is
q = square_; B = 8*q; r = man/2;
piece("board", "plywood", "#f3dfb4") translate([-B/2, -B/2, 0]) cube([B, B, board]);
for (x = [0 : 7], y = [0 : 7]) if ((x + y) % 2 == 0) piece("dark square", "card", "#3f7d5a") translate([(x - 4)*q, (y - 4)*q, board]) cube([q, q, 1]);
for (a = [0 : 3]) rotate(a*90) piece("frame", "hardwood", "#5b3216") translate([0, -B/2, 0]) rotate([90, 0, 0]) linear_extrude(frame) translate([-B/2, 0]) square([B + frame, board + 5]);
module one(x, y, tint, tall = 1) translate([(x - 3.5)*q, (y - 3.5)*q, board + 1]) for (k = [0 : tall - 1]) piece("man", "hardwood", tint) translate([0, 0, k*high]) rotate_extrude() polygon([[0, 0], [r - 1.5, 0], [r, 1.5], [r, high - 1.5], [r - 1.5, high], [r*0.76, high], [r*0.7, high - 1.5], [r*0.5, high - 1.5], [r*0.44, high], [0, high]]);
for (y = [0 : 2], x = [0 : 7]) if ((x + y) % 2 == 0 && [x, y] != [4, 2]) one(x, y, "#d8342c");
for (y = [5 : 7], x = [0 : 7]) if ((x + y) % 2 == 0 && [x, y] != [3, 5]) one(x, y, "#2a2c30");
one(5, 3, "#d8342c"); one(2, 4, "#2a2c30");
