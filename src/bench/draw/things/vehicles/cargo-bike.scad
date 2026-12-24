// Cargo bike
// also: box bike, long bike, cargo bicycle, family bike, delivery bike
// A long bike with a wooden box between the handlebar and a small front wheel, for shopping or two children. A rod under the box turns the wheel.
place("outside");
box = 700;        // how long the box is
width = 620;      // how wide the box is
deep = 330;       // how deep the box is
wheel = 660;      // how big the back wheel is
front = 500;      // how big the front wheel is
saddle = 960;     // how high the saddle is
bar = 640;        // how wide the handlebar is
spokes = 20;      // how many spokes each wheel has
holds(80, "two children", "box floor");
R = wheel/2; r = front/2; tw = 44; ya = 440; bb = [0, 0, R - 50]; u = [0, cos(73), sin(73)]; k = [0, cos(76), sin(76)]; h = [0, cos(71), sin(71)]; zb = 235;
yc = -550; b0 = yc - 60; b1 = b0 - box; yf = b1 - 130 - r; K = [0, yc, zb + 20]; A = [0, yf + 45, r]; zf = zb + 54; c = "#3f7d58"; dark = "#2b2d30"; steel = "#c9ced3"; tan_ = "#8a5a34"; oak = "#d9a566"; ply = 15; ys = b0 - box*0.4;
S1 = bb + 400*u; SP = bb + (saddle - 45 - bb[2])/sin(73)*u; B = K + 770*k + [0, -50, 10]; cx = -46;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 14); }
module pipe(n, p, q, d, k) piece(n, "steel", k) difference() { rod(p, q, d); e = (q - p)/norm(q - p); rod(p - e, q + e, d - (d > 33 ? 6 : 3)); }
module turn90() rotate([0, 90, 0]) children();
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module wheel_at(y, R) translate([0, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - tw/2, 0]) circle(d = tw, $fn = 10); piece("rim", "aluminium", steel) rotate_extrude($fn = 40) translate([R - tw - 11, -12]) square([14, 24]);
  piece("spokes", "bought", steel) for (i = [0 : spokes - 1]) rotate(i*360/spokes) translate([0, i % 4 < 2 ? 17 : -17, 0]) rotate([0, i % 2 == 0 ? 84 : 96, 0]) cylinder(d = 3, h = R - tw - 6, $fn = 5);
  piece("hub", "bought", "#8d9298") { cylinder(d = 40, h = 64, center = true); cylinder(d = 10, h = 138, center = true); } }
turns([0, yf, r], [1, 0, 0]) wheel_at(yf, r);
turns([0, ya, R], [1, 0, 0]) { wheel_at(ya, R); piece("small sprocket", "bought", steel) translate([cx, ya, R]) turn90() cylinder(d = 72, h = 4, center = true); }
pipe("seat tube", bb + 18*u, S1, 34, c); pipe("top tube", K + 440*k + [0, 18, 0], S1 - 26*u, 34, c); pipe("back beam", [0, yc, zb], bb + [0, -18, -8], 48, c); pipe("long beam", [0, yc, zb], [0, b1 - 45, zb], 48, c); pipe("front beam", [0, b1 - 45, zb], A + 372*h + [0, 18, -10], 48, c); pipe("front head tube", A + (r + 44)*h, A + (r + 160)*h, 40, c); pipe("steering column", K + 4*k, K + 480*k, 40, c);
piece("pedal axle housing", "steel", c) translate(bb) turn90() difference() { cylinder(d = 42, h = 70, center = true); cylinder(d = 30, h = 90, center = true); }
for (s = [-1, 1]) { pipe("chain stay", bb + [s*24, 14, 0], [s*61, ya - 14, R - 2], 18, c); pipe("seat stay", S1 - 34*u + [s*16, 8, 0], [s*61, ya - 4, R + 14], 16, c); pipe("fork leg", A + (r + 26)*h + [s*46, 0, 0], [s*56, yf, r], 22, dark);
  piece("wheel plate", "steel", c) translate([s*61, ya, R]) turn90() difference() { cylinder(d = 52, h = 6, center = true); cylinder(d = 10, h = 9, center = true); }
  piece("crank arm", "aluminium", steel) translate(bb + [s*66, 0, 0]) rotate([s*90 - 60, 0, 0]) hull() { turn90() cylinder(d = 32, h = 12, center = true); translate([0, 0, 170]) turn90() cylinder(d = 24, h = 12, center = true); }
  piece("grip", "rubber", tan_) rod(B + [s*(bar/2 - 125), 82, 24], B + [s*bar/2, 122, 30], 34);
  piece("stand leg", "steel", dark) { rod([s*22, ys, zb - 6], [s*230, ys, 11], 20); rod([s*230, ys - 60, 10], [s*230, ys + 60, 10], 20); }
  piece("box side", "plywood", oak) translate([s*(width - ply)/2, 0, 0]) side(ply) polygon([[b0, zf], [b1, zf], [b1 - 55, zf + deep], [b0, zf + deep + 60]]); }
piece("fork crown", "steel", dark) translate(A + (r + 30)*h) rotate([-19, 0, 0]) cube([112, 34, 26], center = true);
pipe("handlebar post", K + 482*k, K + 780*k, 28, dark); piece("stem", "aluminium", dark) hull() { translate(K + 770*k) rotate([-14, 0, 0]) cylinder(d = 38, h = 36, center = true); translate(B) turn90() cylinder(d = 34, h = 44, center = true); }
piece("handlebar", "aluminium", steel) { rod(B - [90, 0, 0], B + [90, 0, 0], 22); for (s = [-1, 1]) { rod(B + [s*88, 0, 0], B + [s*(bar/2 - 125), 82, 24], 22); rod(B + [s*(bar/2 - 128), 81, 24], B + [s*(bar/2 - 4), 121, 30], 22); } }
piece("steering rod", "steel", steel) { rod([64, yc, zb - 36], [70, yf + 14, r + 14], 12); rod([0, yc, zb - 36], [64, yc, zb - 36], 14); rod([0, yc, zb - 40], [0, yc, zb - 20], 28); }
piece("saddle post", "aluminium", steel) rod(S1 - 90*u, SP, 28); piece("saddle", "bought", tan_) translate([0, SP[1], saddle - 45]) linear_extrude(40, scale = 0.9) hull() { translate([0, 60]) scale([1.3, 1]) circle(d = 140); translate([0, -120]) circle(d = 45); }
turns(bb, [1, 0, 0]) { piece("crank axle", "steel", steel) translate(bb) turn90() cylinder(d = 17, h = 140, center = true); piece("chain ring", "bought", steel) translate(bb + [cx, 0, 0]) turn90() cylinder(d = 176, h = 4, center = true, $fn = 36); }
piece("chain", "bought", "#6b6f75") translate([cx, 0, 0]) side(7) difference() { hull() { translate([0, bb[2]]) circle(r = 95); translate([ya, R]) circle(r = 43); } hull() { translate([0, bb[2]]) circle(r = 88); translate([ya, R]) circle(r = 36); } }
for (y = [b0 - 110, b1 + 110]) piece("cross bar", "steel", dark) translate([0, y, zb + 39]) difference() { cube([width - 40, 30, 30], center = true); cube([width, 26, 26], center = true); }
piece("box floor", "plywood", oak) translate([0, (b0 + b1)/2, zf + ply/2]) cube([width - 2*ply, box, ply], center = true);
piece("box back", "plywood", oak) translate([0, b0 - ply/2, zf + ply + (deep + 40)/2]) cube([width - 2*ply, ply, deep + 40], center = true);
piece("box front", "plywood", c) side(width - 2*ply) polygon([[b1, zf + ply], [b1 + ply, zf + ply], [b1 + ply - 52, zf + deep], [b1 - 52, zf + deep]]);
piece("bench for children", "plywood", "#e4a93c") translate([0, b0 - ply - 115, zf + 200]) cube([width - 2*ply, 230, ply], center = true);
