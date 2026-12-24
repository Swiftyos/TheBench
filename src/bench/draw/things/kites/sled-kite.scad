// Sled kite
// also: scott sled, easy kite, flat kite, kids kite
// The simplest kite there is: one sheet, two sticks up and down, and a flap at each side. The wind opens it like a sail.
place("hand");
height = 700;     // how tall the kite is
width = 420;      // how far apart the two sticks are
flap = 210;       // how wide the side flaps are
stick = 10;       // how thick the sticks are
vent = 110;       // how big the holes are
tails = 2;        // how many tails there are
tail = 750;       // how long the tails are
W = width/2; fold = 62; lean = 26; red = "#e4472e"; blue = "#2f8fc4"; yel = "#f5c32c"; zf = height*0.64;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 12); }
module flat(t) rotate([90, 0, 0]) linear_extrude(t) children();          // a sheet seen from the front, its back at y = 0
tip = [W + flap*cos(fold), -flap*sin(fold), zf]; G = [0, -height*0.95, height*0.52];
rotate([-lean, 0, 0]) {
  piece("sail", "cloth", yel) flat(2) difference() { translate([-W, 0]) square([width, height]); for (s = [-1, 1]) translate([s*W*0.48, height*0.24]) circle(d = vent); translate([0, height*0.66]) circle(d = height*0.24); }
  piece("sun", "cloth", red) flat(2) translate([0, height*0.66]) circle(d = height*0.24);
  for (s = [-1, 1]) { piece("side flap", "cloth", s < 0 ? red : blue) translate([s*W, -1, 0]) rotate([0, 0, -s*fold]) translate([0, 1, 0]) flat(2) polygon([[0, 0], [s*flap, zf], [0, height]]);
    piece("stick", "wood", "#d9b27c") translate([s*(W - stick/2), stick/2, 0]) cylinder(d = stick, h = height);
    piece("bridle", "rope", "#f4efe2") rod([s*tip[0], tip[1], tip[2]], G, 3); }
  piece("ring", "bought", "#c9ced3") translate(G + [0, -7, 0]) rotate([0, 90, 0]) rotate_extrude() translate([8, 0]) circle(d = 3); }
for (i = [0 : tails - 1]) piece("tail", "cloth", i % 2 == 0 ? blue : red) translate([tails < 2 ? 0 : (2*i/(tails - 1) - 1)*(W - 20), -1, 6]) for (k = [0 : 7]) hull() for (j = [k, k + 1]) translate([26*sin(j*65), j*16, -tail*j/8]) cube([36, 2, 2], center = true);
E = [0, (G[1] - 14)*cos(lean) + G[2]*sin(lean), G[2]*cos(lean) - (G[1] - 14)*sin(lean)]; F = E + [0, -260, -420];
piece("kite string", "rope", "#f4efe2") rod(E, F, 3);
translate(F) rotate([58, 0, 0]) { piece("winder", "plywood", "#d9a566") linear_extrude(12, center = true) difference() { square([90, 150], center = true); for (s = [-1, 1]) translate([0, s*75]) circle(d = 56); } piece("wound string", "rope", red) linear_extrude(24, center = true) difference() { square([100, 44], center = true); square([90, 60], center = true); } }
