// Kick scooter
// also: scooter, push scooter, kids scooter, wooden scooter
// You stand on the board with one foot and push with the other. The handlebar turns the front wheel, and the flap at the back is the brake.
place("outside");
wheel = 200;      // how big the wheels are
deck = 480;       // how long the part you stand on is
width = 135;      // how wide the deck is
height = 900;     // how high the handlebar is
bar = 440;        // how wide the handlebar is
board = 27;       // how thick the deck is
holds(90, "a rider", "deck");
R = wheel/2; tw = 40; fy = -deck/2 - 60 - R; ry = deck/2 + R + 14; h = [0, cos(76), sin(76)]; c = "#e4572e"; steel = "#c9ced3"; dark = "#2b2d30";
function H(l) = [0, fy + 20, R] + l*h;
top = (height - R)/sin(76); n0 = [0, -deck/2 + 34, R + board/2]; hd = R + 62;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 20); }
module pipe(n, p, q, d, w, k) piece(n, "steel", k) difference() { rod(p, q, d); e = (q - p)/norm(q - p); rod(p - e, q + e, d - 2*w); }
module turn90() rotate([0, 90, 0]) children();
module wheel_at(y) turns([0, y, R], [1, 0, 0]) translate([0, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - 14, 0]) scale([0.7, 1]) circle(d = tw, $fn = 14); piece("wheel", "bought", "#f2c230") difference() { union() { cylinder(d = wheel - 52, h = 18, center = true); difference() { cylinder(d = wheel - 44, h = 30, center = true, $fn = 40); cylinder(d = wheel - 64, h = 40, center = true, $fn = 40); } cylinder(d = 34, h = 44, center = true); } for (a = [0 : 60 : 300]) rotate(a) translate([R*0.44, 0, 0]) cylinder(d = R*0.26, h = 60, center = true); } piece("axle", "bought", steel) cylinder(d = 10, h = width - 4, center = true); }
wheel_at(fy); wheel_at(ry);
piece("deck", "hardwood", "#d9a566") translate([0, 0, R - board/2]) linear_extrude(board) difference() { hull() { translate([0, -deck/2 + 30]) circle(d = 80); translate([0, -deck/2 + 110]) square([width, 10], center = true); translate([0, ry + 20]) square([width, 44], center = true); } translate([-tw/2 - 6, deck/2]) square([tw + 12, 400]); }
piece("grip tape", "rubber", "#3a3d40") translate([0, 15, R + board/2]) linear_extrude(2) offset(12) square([width - 44, deck - 160], center = true);
piece("brake flap", "steel", c) translate([0, ry, R]) rotate([90, 0, 90]) linear_extrude(tw + 8, center = true) difference() { circle(r = R + 9); circle(r = R + 7); translate([-300, -600]) square([600, 600 + R*0.35]); translate([0, -300]) square([400, 900]); }
piece("flap hinge", "bought", steel) translate([0, ry - R*0.94 - 3, R + board/2]) translate([0, -8, 0]) cube([tw + 8, 36, 5], center = true);
piece("neck plate", "steel", c) translate([0, -deck/2 + 56, R + board/2 + 1.5]) cube([70, 100, 3], center = true);
pipe("neck", n0 + [0, 0, 3], H(hd + 60) + [0, 12, 0], 30, 1.5, c); pipe("lower neck", n0 + [0, 62, 3], n0*0.45 + H(hd + 60)*0.55 + [0, 8, 0], 20, 1.5, c);
pipe("head tube", H(hd + 6), H(hd + 118), 40, 3, c);
for (s = [-1, 1]) pipe("fork leg", H(hd - 14) + [s*36, 0, 0], [s*36, fy, R], 20, 1.5, dark);
piece("fork crown", "steel", dark) translate(H(hd - 6)) rotate([-14, 0, 0]) cube([98, 40, 22], center = true);
pipe("steering tube", H(hd + 5), H(top), 30, 1.5, dark);
piece("collar", "bought", steel) translate(H(hd + 119)) rotate([-14, 0, 0]) difference() { cylinder(d = 46, h = 20); translate([0, 0, -1]) cylinder(d = 30, h = 40); }
pipe("handlebar", H(top) - [bar/2, 0, 0], H(top) + [bar/2, 0, 0], 25, 1.5, steel);
for (s = [-1, 1]) piece("grip", "rubber", c) translate(H(top) + [s*(bar/2 - 55), 0, 0]) turn90() difference() { cylinder(d = 34, h = 116, center = true); translate([0, 0, -s*4]) cylinder(d = 25, h = 116, center = true); }
