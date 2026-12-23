// Bicycle
// also: bike, push bike, city bike, road bike, cycle
// A frame of steel tubes brazed into triangles, with two spoked wheels. The pedals turn a ring, and a chain drives the back wheel.
place("outside");
wheel = 690;      // how big the wheels are
base = 1050;      // how far apart the wheels are
frame = 530;      // how long the seat tube is
saddle = 960;     // how high the saddle is
bar = 600;        // how wide the handlebar is
tube = 30;        // how thick the frame tubes are
spokes = 20;      // how many spokes each wheel has
holds(100, "a rider", "saddle");
R = wheel/2; tw = 36; ya = base*0.42; yf = ya - base; bb = [0, 0, R - 65]; u = [0, cos(73), sin(73)]; h = [0, cos(71), sin(71)]; A = [0, yf + 48, R]; c = "#2f8f8a"; steel = "#c9ced3"; dark = "#2b2d30"; cx = -46;
function H(l) = A + l*h;                                   // along the steering axis
S1 = bb + frame*u; SP = bb + (saddle - 45 - bb[2])/sin(73)*u; lo = R + 34; B = H(lo + 215) + [0, -70, 10];
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 16); }
module pipe(n, p, q, d, k) piece(n, "steel", k) difference() { rod(p, q, d); e = (q - p)/norm(q - p); rod(p - e, q + e, d - 3); }
module turn90() rotate([0, 90, 0]) children();
module wheel_at(y) { translate([0, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - tw/2, 0]) circle(d = tw, $fn = 10); piece("rim", "aluminium", steel) rotate_extrude($fn = 40) translate([R - tw - 11, -12]) square([14, 24]);
    piece("spokes", "bought", steel) for (i = [0 : spokes - 1]) rotate(i*360/spokes) translate([0, i % 4 < 2 ? 17 : -17, 0]) rotate([0, i % 2 == 0 ? 84 : 96, 0]) translate([0, 0, 0]) cylinder(d = 3, h = R - tw - 6, $fn = 5);
    piece("hub", "bought", "#8d9298") { cylinder(d = 36, h = 64, center = true, $fn = 18); for (s = [-1, 1]) translate([0, 0, s*28]) cylinder(d = 58, h = 5, center = true, $fn = 18); cylinder(d = 10, h = 138, center = true, $fn = 10); } } }
turns([0, yf, R], [1, 0, 0]) wheel_at(yf);
turns([0, ya, R], [1, 0, 0]) { wheel_at(ya); piece("small sprocket", "bought", steel) translate([cx, ya, R]) turn90() cylinder(d = 72, h = 4, center = true, $fn = 18); }
pipe("seat tube", bb + 18*u, S1, tube, c); pipe("top tube", H(lo + 118) + [0, 12, 0], S1 - 22*u, tube, c); pipe("down tube", H(lo + 32) + [0, 12, 0], bb + [0, -10, 12], tube, c); pipe("head tube", H(lo + 4), H(lo + 136), 36, c);
piece("pedal axle housing", "steel", c) translate(bb) turn90() difference() { cylinder(d = 42, h = 70, center = true); cylinder(d = 30, h = 90, center = true); }
for (s = [-1, 1]) { pipe("chain stay", bb + [s*24, 14, 0], [s*61, ya - 14, R - 2], 18, c); pipe("seat stay", S1 - 34*u + [s*16, 8, 0], [s*61, ya - 4, R + 14], 16, c);
  piece("wheel plate", "steel", c) translate([s*61, ya, R]) turn90() linear_extrude(6, center = true) difference() { hull() { circle(d = 34); translate([0, -24]) circle(d = 20); translate([-24, -6]) circle(d = 18); } circle(d = 10); }
  pipe("fork leg", H(lo - 14) + [s*46, 0, 0], [s*56, yf, R], 22, dark);
  piece("crank arm", "aluminium", steel) translate(bb + [s*66, 0, 0]) rotate([s*90 - 60, 0, 0]) translate([0, 0, 0]) hull() { turn90() cylinder(d = 32, h = 12, center = true); translate([0, 0, 170]) turn90() cylinder(d = 24, h = 12, center = true); }
  piece("grip", "rubber", "#8a5a34") rod(B + [s*(bar/2 - 125), 62 - 30, 24], B + [s*bar/2, 62, 34], 34); }
piece("fork crown", "steel", dark) translate(H(lo - 10)) rotate([-19, 0, 0]) cube([112, 34, 26], center = true);
pipe("steering tube", H(lo + 2), H(lo + 200), 25, dark);
piece("stem", "aluminium", dark) hull() { translate(H(lo + 190)) rotate([-19, 0, 0]) cylinder(d = 36, h = 36, center = true); translate(B) turn90() cylinder(d = 34, h = 44, center = true); }
piece("handlebar", "aluminium", steel) { rod(B - [90, 0, 0], B + [90, 0, 0], 22); for (s = [-1, 1]) { rod(B + [s*88, 0, 0], B + [s*(bar/2 - 125), 32, 24], 22); rod(B + [s*(bar/2 - 128), 31.6, 23.7], B + [s*(bar/2 - 4), 61, 33.6], 22); } }
piece("saddle post", "aluminium", steel) rod(S1 - 90*u, SP, 27); piece("post clamp", "bought", dark) translate(S1) rotate([-17, 0, 0]) difference() { cylinder(d = 40, h = 20); translate([0, 0, -1]) cylinder(d = 27, h = 30); }
piece("saddle", "bought", "#8a5a34") translate([0, SP[1], saddle - 22]) hull() { for (s = [-1, 1]) translate([s*42, 95, 4]) scale([1, 1.1, 0.45]) sphere(d = 66, $fn = 14); translate([0, -120, 0]) scale([1, 1.4, 0.8]) sphere(d = 40, $fn = 14); translate([0, 0, -14]) cube([40, 120, 18], center = true); }
turns(bb, [1, 0, 0]) { piece("crank axle", "steel", steel) translate(bb) turn90() cylinder(d = 17, h = 140, center = true); piece("chain ring", "bought", steel) translate(bb + [cx, 0, 0]) turn90() difference() { cylinder(d = 176, h = 4, center = true, $fn = 36); for (a = [0 : 72 : 288]) rotate(a) translate([52, 0, 0]) cylinder(d = 38, h = 9, center = true); } }
piece("chain", "bought", "#6b6f75") translate([cx, 0, 0]) rotate([90, 0, 90]) linear_extrude(7, center = true) difference() { hull() { translate([0, bb[2]]) circle(r = 95); translate([ya, R]) circle(r = 43); } hull() { translate([0, bb[2]]) circle(r = 88); translate([ya, R]) circle(r = 36); } }
