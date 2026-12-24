// String art
// also: nail and string art, string heart, pin and thread art, thread picture
// Small nails stand in the shape of a heart, and one long thread runs from nail to nail across it. The straight threads make the curves.
place("wall");
width = 300;      // how wide the board is
board = 18;       // how thick the board is
nails = 36;       // how many nails there are
skip = 13;        // how many nails the thread skips each time
nail = 14;        // how high the nails are, above the board
thread = 1.4;     // how thick the thread is
W = width; n = nails; k = W/37; f = -board; H = W*1.02;
raw = [for (i = [0 : 3 : 360]) k*[16*pow(sin(i), 3), 13*cos(i) - 5*cos(2*i) - 2*cos(3*i) - cos(4*i) + 1.5]];
function walk(i, s) = i > 120 ? [] : concat([s], walk(i + 1, s + (i < 120 ? norm(raw[i + 1] - raw[i]) : 0)));
far = walk(0, 0);   // how far along the outline each point is
function look(s, a = 0, b = 120) = b - a < 2 ? a : let (m = floor((a + b)/2)) far[m] > s ? look(s, a, m) : look(s, m, b);
spot = [for (i = [0 : n - 1]) let (s = i*far[120]/n, j = look(s), u = (s - far[j])/max(0.01, far[j + 1] - far[j])) raw[j]*(1 - u) + raw[j + 1]*u];
module line(a, b, z) translate([spot[a][0], f - z, spot[a][1]]) { v = spot[b] - spot[a]; rotate([0, -atan2(v[1], v[0]), 0]) rotate([0, 90, 0]) cylinder(d = thread, h = norm(v), $fn = 3); }
piece("board", "wood", "#1d2b45") translate([-W/2, -board, -H/2]) cube([W, board, H]);
for (p = spot) piece("nail", "bought", "#e3c26a") translate([p[0], f, p[1]]) rotate([90, 0, 0]) { cylinder(d = 2.4, h = nail, $fn = 10); translate([0, 0, nail - 1]) cylinder(d = 5, h = 1.4, $fn = 10); }
piece("red thread", "rope", "#ff5a6b") for (i = [0 : n - 1]) line(i, (i + skip) % n, nail*0.4);
piece("pink thread", "rope", "#ffd9e2") for (i = [0 : n - 1]) line(i, (i + 1) % n, nail*0.72);
