// Tricycle
// also: trike, kids tricycle, three wheeler, toddler trike
// Three wheels, so it never falls over. The pedals are fixed to the big front wheel, and the step at the back is for a friend.
place("outside");
wheel = 300;      // how big the front wheel is
back = 210;       // how big the back wheels are
base = 460;       // how far apart front and back wheels are
track = 390;      // how far apart the back wheels are
seat = 330;       // how high the seat is
grip = 540;       // how high the handlebar is
bar = 400;        // how wide the handlebar is
holds(30, "a child", "seat");
R = wheel/2; r = back/2; tw = 36; fy = -base*0.55; ry = fy + base; h = [0, cos(70), sin(70)]; A = [0, fy + 20, R]; red = "#d93a2b"; dark = "#2b2d30"; steel = "#d3d7db"; cream = "#f7f3e6"; lh = R + 34;
function H(l) = A + l*h;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 16); }
module pipe(n, p, q, d, k) piece(n, "steel", k) difference() { rod(p, q, d); e = (q - p)/norm(q - p); rod(p - e, q + e, d - 3); }
module turn90() rotate([0, 90, 0]) children();
module wheel_at(x, y, R, w) translate([x, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - 13, 0]) scale([0.75, 1]) circle(d = w, $fn = 12); piece("wheel", "bought", cream) difference() { union() { cylinder(d = 2*R - 46, h = 10, center = true); difference() { cylinder(d = 2*R - 42, h = w - 8, center = true, $fn = 40); cylinder(d = 2*R - 60, h = w, center = true, $fn = 40); } cylinder(d = 38, h = w + 6, center = true); cylinder(d = 2*R - 90, h = 14, center = true); } for (a = [0 : 72 : 288]) rotate(a) translate([R*0.52, 0, 0]) cylinder(d = R*0.3, h = 60, center = true); } }
turns([0, fy, R], [1, 0, 0]) { wheel_at(0, fy, R, tw + 6); piece("pedal axle", "steel", steel) translate([0, fy, R]) turn90() cylinder(d = 12, h = 130, center = true);
  for (s = [-1, 1]) translate([0, fy, R]) rotate([s*90 - 50, 0, 0]) { piece("crank", "steel", steel) translate([s*62, 0, 0]) hull() { turn90() cylinder(d = 24, h = 8, center = true); translate([0, 0, 82]) turn90() cylinder(d = 18, h = 8, center = true); } piece("pedal", "rubber", dark) translate([s*98, 0, 82]) cube([64, 56, 20], center = true); } }
turns([0, ry, r], [1, 0, 0]) { for (s = [-1, 1]) wheel_at(s*track/2, ry, r, tw); piece("back axle", "steel", steel) translate([0, ry, r]) turn90() cylinder(d = 12, h = track + 60, center = true); }
for (s = [-1, 1]) { pipe("fork leg", H(lh - 6) + [s*38, 0, 0], [s*42, fy, R], 20, red); piece("axle plate", "steel", red) translate([s*(track/2 - 40), ry, r]) turn90() linear_extrude(4, center = true) difference() { hull() { circle(d = 34); translate([-r*0.55 - 14, 0]) square([8, 60], center = true); } circle(d = 12); }
  piece("grip", "rubber", red) translate(H(0) + (grip - R)/sin(70)*h + [s*(bar/2 - 50), 40, 0]) turn90() difference() { cylinder(d = 32, h = 104, center = true); translate([0, 0, -s*4]) cylinder(d = 20, h = 104, center = true); }
  piece("ribbons", "cloth", s < 0 ? "#2f9fd0" : "#f2c230") translate(H(0) + (grip - R)/sin(70)*h + [s*bar/2, 40, 0]) for (a = [-25, 0, 25]) rotate([a, 0, 0]) hull() { cube([10, 8, 3], center = true); translate([s*36, 0, -92]) cube([3, 14, 3], center = true); } }
piece("fork crown", "steel", red) translate(H(lh)) rotate([-20, 0, 0]) cube([98, 30, 24], center = true);
zd = r + r*0.55 + 18; pipe("head tube", H(lh + 14), H(lh + 104), 36, red); pipe("steering tube", H(lh + 6), H((grip - R)/sin(70) - 8), 25, steel);
B = [0, ry - 95, zd + 6 + 13]; pipe("frame tube", H(lh + 46) + [0, 14, 0], B + [0, -14, 6], 34, red); T = H(lh + 46)*0.42 + B*0.58;
piece("step", "plywood", red) translate([0, ry, zd]) linear_extrude(12) offset(16) square([track - 92, 170], center = true); piece("grip mat", "rubber", dark) translate([0, ry + 20, zd + 12]) linear_extrude(2) offset(10) square([track - 130, 90], center = true);
piece("frame foot", "steel", red) translate([0, ry - 60, zd + 12]) { translate([0, 0, 2]) cube([80, 60, 4], center = true); translate([0, -30, 14]) cube([36, 44, 24], center = true); }
pipe("seat post", T, T + [0, 24, seat - 34 - T[2]], 25, steel);
piece("seat", "bought", dark) translate(T + [0, 30, seat - 34 - T[2]]) hull() { translate([0, 50, 17]) scale([1.25, 1, 0.24]) sphere(d = 150, $fn = 20); translate([0, -75, 17]) scale([1, 1.3, 0.5]) sphere(d = 60, $fn = 16); }
piece("handlebar", "steel", steel) translate(H((grip - R)/sin(70))) { turn90() cylinder(d = 34, h = 40, center = true); rod([0, 0, 0], [-60, 0, 0], 20); rod([0, 0, 0], [60, 0, 0], 20); for (s = [-1, 1]) { rod([s*58, 0, 0], [s*(bar/2 - 104), 40, 0], 20); rod([s*(bar/2 - 106), 40, 0], [s*(bar/2 - 3), 40, 0], 20); } }
piece("bell", "bought", "#f2c230") translate(H((grip - R)/sin(70)) + [44, 0, 10]) { cylinder(d = 14, h = 8); translate([0, 0, 8]) intersection() { sphere(d = 48, $fn = 20); translate([0, 0, 15]) cube([60, 60, 30], center = true); } }
