// Board game
// also: race game, family board game, ludo board, home made board game
// A folding board with a path of coloured squares from start to finish, a die, four pawns and a pile of cards. Make up your own rules.
place("desk");
size = 420;       // how wide the board is
square_ = 52;     // how wide the squares are
pawn = 44;        // how high the pawns are
thick = 6;        // how thick the board is
die = 18;         // how wide the die is
s = size; q = square_; z = thick + 1; c = ["#e4372e", "#f2b632", "#2f9e5a", "#2f7fd0", "#8e44ad"]; n = floor((s - 40)/q); o = -(n - 1)*q/2;
path = concat([for (i = [0 : n - 1]) [i, 0]], [for (j = [1, 2]) [n - 1, j]], [for (i = [n - 2 : -1 : 0]) [i, 2]], [for (j = [3, 4]) [0, j]], [for (i = [1 : n - 1]) [i, 4]], [for (j = [5 : n - 1]) [n - 1, j]], [for (i = [n - 2 : -1 : 3]) [i, n - 1]]);
for (k = [-1, 1]) piece("half of the board", "plywood", "#1f6a5c") translate([k*s/4, 0, thick/2]) cube([s/2, s, thick], center = true);
for (i = [0 : len(path) - 1]) piece("path square", "card", i == 0 || i == len(path) - 1 ? "#ffffff" : c[i % 5]) translate([o + path[i][0]*q, o + path[i][1]*q, thick]) linear_extrude(1) offset(4) square(q - 12, center = true);
module word(at, t) piece("letters", "card", "#1f2126") translate([o + at[0]*q, o + at[1]*q - q*0.1, thick + 1]) linear_extrude(0.5) text(t, size = q*0.2, halign = "center");
word(path[0], "GO"); word(path[len(path) - 1], "END");
for (p = [[1, 0], [3, 1], [8, 2], [13, 3]]) translate([o + path[p[0]][0]*q, o + path[p[0]][1]*q, z]) piece("pawn", "hardwood", c[p[1]]) rotate_extrude() scale(pawn/44) polygon([[0, 0], [12, 0], [12, 4], [9, 7], [5, 24], [7, 26], [5, 28], [9, 33], [9, 38], [5, 43], [0, 44]]);
for (k = [0, 1]) piece("pile of cards", "card", k == 0 ? "#fdfdf8" : "#2f7fd0") translate([o + (n*0.42)*q, o + (n - 1.45)*q, thick + k*10]) rotate(12) linear_extrude(k == 0 ? 10 : 1) offset(4) square([62, 42], center = true);
piece("question mark", "card", "#ffffff") translate([o + (n*0.42)*q, o + (n - 1.45)*q, thick + 11]) rotate(12) translate([0, -13]) linear_extrude(0.5) text("?", size = 26, halign = "center");
translate([o + q*1.3, o + q*(n - 1.2), thick]) rotate(25) { piece("die", "hardwood", "#ffffff") linear_extrude(die) offset(2) square(die - 4, center = true); for (p = [[0, 0], [-1, -1], [1, 1]]) piece("spot", "paper", "#1f2126") translate([p[0], p[1], 0]*die*0.25 + [0, 0, die]) cylinder(d = die*0.2, h = 0.5, $fn = 12); }
