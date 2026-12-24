// Chess set
// also: chess board, chess pieces, wooden chess set, chessboard
// A board of 64 squares with two armies of turned wooden pieces, light against dark, set out for the first move.
place("desk");
square_ = 50;     // how wide the squares are
king = 92;        // how high the king is
foot = 34;        // how wide each foot is
frame = 24;       // how wide the frame is
board = 18;       // how thick the board is
q = square_; B = 8*q; r = foot/2; light = "#f3dfb4"; dark = "#4a2f22";
stem = [[0, 0], [1, 0], [1, 0.07], [0.82, 0.13], [0.5, 0.22], [0.36, 0.5]];   // every piece starts like this: how far out, how high
module turned(h, wide, more) rotate_extrude() polygon([for (p = concat(stem, more)) [p[0]*r*wide, p[1]*h]]);
module pawn() turned(king*0.54, 0.86, [[0.34, 0.56], [0.66, 0.6], [0.66, 0.64], [0.4, 0.68], [0.58, 0.77], [0.58, 0.88], [0.36, 0.98], [0, 1]]);
module rook() difference() { turned(king*0.6, 0.95, [[0.46, 0.62], [0.72, 0.7], [0.74, 1], [0.48, 1], [0.48, 0.84], [0, 0.84]]); for (a = [0, 90]) rotate(a) translate([0, 0, king*0.6]) cube([r*3, r*0.36, king*0.13], center = true); }
module bishop() difference() { turned(king*0.78, 0.92, [[0.34, 0.54], [0.7, 0.59], [0.4, 0.63], [0.6, 0.74], [0.44, 0.87], [0.14, 0.94], [0.2, 0.97], [0, 1]]); translate([r*0.4, 0, king*0.67]) rotate([0, -35, 0]) cube([r*0.9, r*2, 2], center = true); }
module queen() turned(king*0.9, 1, [[0.32, 0.58], [0.72, 0.64], [0.4, 0.68], [0.66, 0.9], [0.4, 0.9], [0.2, 0.94], [0.22, 0.98], [0, 1]]);
module king_() { turned(king*0.88, 1, [[0.34, 0.6], [0.76, 0.66], [0.44, 0.7], [0.66, 0.92], [0.3, 1], [0, 1]]); translate([0, 0, king*0.93]) { cube([4, 4, king*0.15], center = true); cube([12, 4, 4], center = true); } }
module knight() { rotate_extrude() polygon([for (p = [[0, 0], [1, 0], [1, 0.07], [0.82, 0.13], [0.86, 0.2], [0, 0.2]]) [p[0]*r, p[1]*king*0.7]]); rotate([90, 0, 90]) linear_extrude(r*0.8, center = true) polygon([for (p = [[-0.24, 0.19], [0.24, 0.19], [0.2, 0.36], [0.06, 0.52], [0.12, 0.57], [0.31, 0.53], [0.38, 0.61], [0.34, 0.71], [0.15, 0.86], [0.1, 1], [0.02, 0.89], [-0.14, 0.84], [-0.27, 0.66], [-0.3, 0.42]]) p*king*0.7]); }
module man(name, x, y, tint) translate([(x - 3.5)*q, (y - 3.5)*q, board + 1]) rotate(y > 3 ? 180 : 0) piece(name, "hardwood", tint) children();
piece("board", "plywood", light) translate([-B/2, -B/2, 0]) cube([B, B, board]);
for (x = [0 : 7], y = [0 : 7]) piece((x + y) % 2 == 0 ? "dark square" : "light square", "card", (x + y) % 2 == 0 ? "#8a4f2c" : light) translate([(x - 4)*q, (y - 4)*q, board]) cube([q, q, 1]);
for (a = [0 : 3]) rotate(a*90) piece("frame", "hardwood", "#5b3216") translate([0, -B/2, 0]) rotate([90, 0, 0]) linear_extrude(frame) translate([-B/2, 0]) square([B + frame, board + 1]);
for (s = [[0, 1, light], [7, 6, dark]]) { for (x = [0 : 7]) man("pawn", x, s[1], s[2]) pawn(); for (x = [0, 7]) man("rook", x, s[0], s[2]) rook(); for (x = [1, 6]) man("knight", x, s[0], s[2]) knight(); for (x = [2, 5]) man("bishop", x, s[0], s[2]) bishop(); man("queen", 3, s[0], s[2]) queen(); man("king", 4, s[0], s[2]) king_(); }
