// Ray gun prop
// also: toy ray gun, space blaster toy, retro ray gun, science fiction prop
// A bright toy from an old space comic, turned and printed for dressing up. It has fins, rings and a big ball on the end, and it doesn't shoot anything.
place("hand");
long = 300;       // how long it is
fat = 82;         // how fat the body is
rings = 4;        // how many rings there are
ring = 74;        // how wide the biggest ring is
fin = 54;         // how high the fins are
ball = 34;        // how big the ball at the end is
grip = 112;       // how long the handle is
teal = "#1fa3a3"; orange = "#ff7a35"; yellow = "#ffd23f"; red = "#e4344f"; cream = "#fff4dc"; r = fat/2; y0 = long*0.5; b = long*0.48; q = long - b; z = grip + r*0.7;
/* The body is a fat drop, with its thin end at the front. Everything on it is turned round the same line. */
module lathe(P) translate([0, 0, z]) rotate([90, 0, 0]) rotate_extrude() polygon(P);
drop = [[0, -y0], [r*0.5, -y0 + 2], [r*0.82, -y0 + b*0.14], [r, -y0 + b*0.36], [r*0.9, -y0 + b*0.62], [r*0.58, -y0 + b*0.86], [r*0.36, -y0 + b], [0, -y0 + b]];
module body() lathe(drop);
piece("body", "wood", teal) body();
piece("barrel", "wood", cream) lathe([[0, -y0 + b], [r*0.3, -y0 + b], [r*0.2, y0 - ball], [0, y0 - ball]]);
for (i = [0 : rings - 1]) let(u = -y0 + b + 14 + i*(q - ball - 24)/rings, w = ring/2*(1 - 0.17*i)) piece("ring", "plywood", i%2 ? yellow : orange) difference() { lathe([[0, u], [w - 2, u], [w, u + 2], [w, u + 4], [w - 2, u + 6], [0, u + 6]]); lathe([[0, -y0 + b], [r*0.3, -y0 + b], [r*0.2, y0 - ball], [0, y0 - ball]]); }
piece("ball", "wood", red) difference() { translate([0, -y0 + ball*0.62, z]) sphere(d = ball); lathe([[0, -y0 + b], [r*0.3, -y0 + b], [r*0.2, y0 - ball], [0, y0 - ball]]); }
for (a = [0, 120, 240]) piece("fin", "plywood", orange) difference() { translate([0, 0, z]) rotate([0, a, 0]) rotate([90, 0, 90]) linear_extrude(6, center = true) polygon([[y0 + 26, r + fin*0.7], [y0 + 8, r + fin*0.78], [y0 - b*0.52, r*0.92], [y0 - b*0.52, r*0.5], [y0 - 4, 0], [y0 + 4, r*0.6]]); body(); }
/* The handle leans back, with a round trigger in front of it. */
module handle() translate([0, y0 - b*0.42, z - r*0.7]) rotate([14, 0, 0]) hull() { translate([0, 0, -4]) scale([0.66, 1, 1]) cylinder(d = 46, h = 30); translate([0, 4, -grip*0.8]) scale([0.72, 1, 1]) cylinder(d = 50, h = 14); }
piece("handle", "wood", cream) difference() { handle(); body(); }
piece("trigger", "plywood", red) difference() { translate([0, y0 - b*0.42 - 24, z - r*0.62]) rotate([90, 0, 90]) linear_extrude(9, center = true) difference() { translate([-14, -20]) scale([1, 1.1]) circle(r = 24); translate([-14, -20]) scale([1, 1.1]) circle(r = 17); } body(); handle(); }
piece("dial", "wood", yellow) difference() { for (s = [-1, 1]) translate([0, y0 - b*0.36, z]) rotate([0, s*90, 0]) cylinder(d1 = r*1.1, d2 = r*0.9, h = r + 6); body(); }
piece("sight", "wood", red) difference() { hull() { translate([0, y0 - b*0.6, z + r*0.7]) sphere(d = 12); translate([0, y0 - b*0.5, z + r + 14]) sphere(d = 14); } body(); translate([0, 0, z]) rotate([90, 0, 90]) linear_extrude(6, center = true) polygon([[y0 + 26, r + fin*0.7], [y0 + 8, r + fin*0.78], [y0 - b*0.52, r*0.92], [y0 - b*0.52, r*0.5], [y0 - 4, 0], [y0 + 4, r*0.6]]); }
