// Tic-tac-toe
// also: noughts and crosses, tic tac toe board, xs and os
// A wooden board with nine square hollows, and thick wooden crosses and rings to put in them. Three in a row wins.
place("desk");
cell = 70;        // how wide the squares are
wall = 9;         // how wide the bars between the squares are
board = 12;       // how thick the board is
man = 15;         // how thick the playing pieces are
play = 8;         // how much room there is round the men
c = cell; W = 3*c + 4*wall; r = (c - play)/2; moves = [["x", 0, 2], ["o", 1, 1], ["x", 2, 0], ["o", 2, 2], ["x", 0, 0], ["o", 0, 1], ["x", 1, 0]];
piece("board", "plywood", "#e9d3a6") linear_extrude(6) offset(10) square(W - 20, center = true);
piece("grid", "plywood", "#7a4326") translate([0, 0, 6]) linear_extrude(board - 6) difference() { offset(10) square(W - 20, center = true); for (x = [-1 : 1], y = [-1 : 1]) translate([x, y]*(c + wall)) offset(4) square(c - 8, center = true); }
for (m = moves) translate([(m[1] - 1)*(c + wall), (m[2] - 1)*(c + wall), 6]) if (m[0] == "x") piece("cross", "hardwood", "#d8342c") linear_extrude(man) for (a = [45, 135]) rotate(a) offset(3) square([2*r - 4, r*0.44 - 6], center = true); else piece("ring", "hardwood", "#2f7fd0") rotate_extrude() translate([r*0.72 - 1, 0]) polygon([[-r*0.25, 0], [r*0.25, 0], [r*0.25, man - 3], [r*0.25 - 3, man], [-r*0.25 + 3, man], [-r*0.25, man - 3]]);
