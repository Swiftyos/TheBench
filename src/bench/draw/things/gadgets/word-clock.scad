// Word clock
// also: letter clock, text clock, clock that tells time in words
// It says the time in words: lights behind the black front shine through the right letters, such as QUARTER PAST FIVE.
place("wall");
width = 240;      // how wide the clock is
depth = 45;       // how deep the clock is
board = 12;       // how thick the wood is
front = 2.4;      // how thick the black front is
letter = 0.76;    // how much of its square a letter fills
rows = ["ATWENTYD", "QUARTERY", "FIVEHALF", "DPASTORO", "FIVEIGHT", "SIXTHREE", "TWELEVEN", "FOURNINE"];
lit = [[1, 0, 7], [3, 1, 4], [4, 0, 4]];
dull = [[0, 0, 8], [1, 7, 1], [2, 0, 8], [3, 0, 1], [3, 5, 3], [4, 4, 4], [5, 0, 8], [6, 0, 8], [7, 0, 8]];
n = 8; in = width - 2*board; p = (in - 14)/n; d = max(depth, 42); f = -d/2; m = width/2; y1 = f + 2 + front; function at(i) = (i - (n - 1)/2)*p;
function holed(c) = len([for (h = ["A", "D", "O", "P", "Q", "R"]) if (h == c) 1]) > 0;   // a thin bridge keeps the middles of these letters from falling out
for (s = [-1, 1]) { piece("side", "plywood", "#c99a62") translate([s*(width - board)/2, 0, m]) cube([board, d, width], center = true); piece("rail", "plywood", "#d8ac74") translate([0, 0, m + s*(width - board)/2]) cube([in, d, board], center = true); }
piece("front", "printed plastic", "#17181b") translate([0, y1, m]) rotate([90, 0, 0]) linear_extrude(front) difference() { square(in, center = true); for (j = [0 : n - 1], i = [0 : n - 1]) translate([at(i), -at(j) - p*min(letter, 0.86)/2]) difference() { text(rows[j][i], size = p*min(letter, 0.86), halign = "center"); if (holed(rows[j][i])) translate([-0.8, -2]) square([1.6, p]); } }
module strip(w, c) piece("diffuser", "paper", c) translate([at(w[1]) + (w[2] - 1)*p/2, y1 + 0.5, m - at(w[0])]) cube([w[2]*p, 1, p], center = true);
for (w = lit) strip(w, "#ffe88f"); for (w = dull) strip(w, "#5b5e66");
piece("light grid", "printed plastic", "#e9e6df") translate([0, y1 + 1, m]) rotate([-90, 0, 0]) linear_extrude(13) difference() { square(n*p + 6, center = true); for (i = [0 : n - 1], j = [0 : n - 1]) translate([at(i), at(j)]) square(p - 1.6, center = true); }
for (j = [0 : n - 1]) piece("LED strip", "bought", "#fff3c4") translate([0, y1 + 15.5, m + at(j)]) cube([n*p, 3, 10], center = true);
piece("light board", "plywood", "#c99a62") translate([0, y1 + 18.5, m]) cube([in, 3, in], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, y1 + 24, width*0.4]) cube([51, 8, 21], center = true);
piece("light sensor", "bought", "#e9e6df") translate([m - 30, f + 8, width]) { translate([0, 0, -board - 2]) cylinder(d = 5, h = board + 2.5); }
piece("back", "plywood", "#c99a62") translate([0, d/2 - 1.5, m]) difference() { cube([in, 3, in], center = true); translate([0, 0, in*0.36]) rotate([90, 0, 0]) cylinder(d = 9, h = 9, center = true); }
piece("USB socket", "bought", "#8a8d90") translate([0, d/2 - 4, width*0.2]) cube([9, 9, 5], center = true);
