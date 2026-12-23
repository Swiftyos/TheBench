// Rowing boat
// also: row boat, dinghy, rowboat, small wooden boat, fishing boat
// A short wide boat with a pointed front and a flat back. You sit in the middle facing the back and pull on two oars.
place("water");
length = 3000;    // how long it is
width = 1280;     // how wide it is
deep = 430;       // how deep it is
ply = 9;          // how thick the plywood is
oar = 2100;       // how long the oars are
rail = 27;        // how thick the rails are
holds(160, "two people", "seat");
n = 2*5; L = length/2; W = width/2; blue = "#2f7fa8"; white = "#f4f1e8"; oak = "#c98a4b";
function f(t) = t < 0.6 ? pow(sin(90*t/0.6), 0.75) : 1 - 0.55*pow((t - 0.6), 1.6);       // how full the boat is, from the front, 0, to the back, 1
function key(t) = 170*pow(max(0, 1 - t/0.55), 2) + 60*pow(max(0, (t - 0.55)/0.45), 2);   // the line of the bottom
function top(t) = deep + 150*pow(1 - t, 2) + 30*t*t;                                    // the line of the rail
low = [for (i = [0 : n]) let (t = i/n) [W*0.68*f(t) + 5, -L + 200 + t*(length - 220), key(t)]];
high = [for (i = [0 : n]) let (t = i/n) [W*f(t) + 5, -L + t*length, top(t)]];
function mid(A, y, k) = let (i = max([for (j = [0 : n - 1]) if (A[j][1] <= y) j]), r = (y - A[i][1])/(A[i + 1][1] - A[i][1])) A[i][k]*(1 - r) + A[i + 1][k]*r;
function wide(y, z) = let (a = mid(low, y, 0), b = mid(high, y, 0), za = mid(low, y, 2), zb = mid(high, y, 2)) a + (b - a)*(z - za)/(zb - za) - ply;      // half the room inside
function floor_(y) = mid(low, y, 2) + ply/2*(1 + abs(mid(low, y + 1, 2) - mid(low, y - 1, 2))/2);      // the top of the bottom panel
function flip(p, s) = [s*p[0], p[1], p[2]];
module dot(p, s) translate(flip(p, s)) cube([ply, abs(p[1]) < 95 && p[1] > -5 ? 0.2 : ply, ply], center = true);
for (h = [0, 1]) { a = h*n/2; e = h == 0 ? "front" : "back";        // each panel is two lengths, joined in the middle
  piece(str(e, " bottom panel"), "plywood", white) for (i = [a : a + n/2 - 1]) hull() for (p = [low[i], low[i + 1]], s = [-1, 1]) dot(p, s);
  for (s = [-1, 1]) piece(str(e, " side panel"), "plywood", blue) for (i = [a : a + n/2 - 1]) hull() for (p = [low[i], low[i + 1], high[i], high[i + 1]]) dot(p, s); }
for (s = [-1, 1]) piece("rail", "wood", oak) for (i = [0 : n - 1]) hull() for (p = [high[i], high[i + 1]]) translate(flip(p, s) + [s*(ply/2 + 10), 0, 0]) cube([20, 14, rail + 17], center = true);
piece("back board", "plywood", oak) hull() for (s = [-1, 1]) { translate(flip(low[n], s) + [-s*8, 16, 0]) cube([4, 18, 6], center = true); translate(flip(high[n], s) + [-s*8, -4, 0]) cube([4, 18, 6], center = true); }
for (q = [[0.24, 260], [0.56, 270], [0.88, 300]]) { t = q[0]; y = -L + t*length; z = 260 + key(t)*0.5; y0 = y - q[1]/2; y1 = y + q[1]/2;
  piece("seat", "hardwood", "#e2c08d") translate([0, 0, z]) linear_extrude(27) polygon([[-wide(y0, z), y0], [wide(y0, z), y0], [wide(y1, z), y1], [-wide(y1, z), y1]]);
  piece("seat post", "wood", oak) rotate([90, 0, 90]) linear_extrude(44, center = true) polygon([[y0 + 30, floor_(y0 + 30)], [y1 - 30, floor_(y1 - 30)], [y1 - 30, z], [y0 + 30, z]]); }
piece("nose piece", "wood", oak) hull() for (i = [0, 1], s = [-1, 1]) translate(flip(high[i], s) + [-s*4, i == 0 ? 8 : -90, rail/2 + 4]) cube(18, center = true);
to = 0.42; oy = -L + to*length; ox = W*f(to) + 14;
for (s = [-1, 1]) { piece("oarlock", "bought", "#8d9298") translate([s*ox, oy, top(to) + 21]) { cylinder(d = 40, h = 10, center = true); translate([0, 0, 34]) rotate([90, 0, 0]) rotate([0, 0, 180]) rotate_extrude(angle = 180) translate([29, 0]) circle(d = 11); }
  translate([s*ox, oy, top(to) + 55]) rotate([0, s*9, 0]) rotate(s*-8) piece("oar", "wood", "#e4a93c") { translate([-s*oar*0.28, 0, 0]) rotate([0, s*90, 0]) cylinder(d = 46, h = oar*0.72); translate([-s*(oar*0.28 + 55), 0, 0]) rotate([0, 90, 0]) cylinder(d = 34, h = 116, center = true); translate([s*oar*0.55, 0, 0]) hull() { cube([oar*0.27, 130, 9], center = true); translate([-s*oar*0.17, 0, 0]) cube([20, 40, 20], center = true); } } }
