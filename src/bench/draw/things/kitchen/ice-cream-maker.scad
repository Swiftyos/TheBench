// Ice cream maker
// also: ice cream churn, hand cranked ice cream freezer, ice cream bucket
// A steel can of cream turns in a wooden bucket packed with ice and salt. Keep cranking for half an hour and the cream freezes smooth.
place("floor");
across = 260;     // how wide the bucket is
height = 270;     // how high the bucket is
staves = 16;      // how many staves there are
wood = 15;        // how thick the wood is
can = 160;        // how wide the can is
crank = 120;      // how long the crank is
R = across/2; r = R*0.86; H = height; gear = 78; steel = "#c3c8ce"; k = R/r; C = min(can, 2*(r - wood) - 36);
module stave(o) { a = 360/staves; polygon([for (q = [[r - wood, -a/2], [r + o, -a/2], [r + o, a/2], [r - wood, a/2]]) q[0]*[cos(q[1]), sin(q[1])]]); }
for (i = [0 : staves - 1]) rotate(i*360/staves) piece("stave", "wood", i % 2 == 0 ? "#c98d50" : "#b87a40") linear_extrude(H, scale = k) stave(0);
for (z = [0.12, 0.72]) { q = (r + (R - r)*z)*0.984; piece("steel hoop", "steel", "#4a4e54") translate([0, 0, H*z]) difference() { cylinder(r1 = r + (R - r)*z + 2, r2 = r + (R - r)*z + 2 + (R - r)*24/H, h = 24); translate([0, 0, -0.1]) linear_extrude(26, scale = 1 + (k - 1)*26/H/(1 + (k - 1)*z)) circle(r = (r + (R - r)*z) + 0.1, $fn = staves); } }
piece("bucket bottom", "wood", "#b87a40") translate([0, 0, 12]) rotate(180/staves) cylinder(r = (r - wood)*1.005, h = 18, $fn = staves);
piece("crushed ice", "bought", "#d5ecf5") translate([0, 0, 30]) difference() { cylinder(r1 = r - wood - 9, r2 = R - wood - 11, h = H - 48); translate([0, 0, -1]) cylinder(d = C + 0.4, h = H); }
piece("steel can", "bought", steel) translate([0, 0, 30]) difference() { cylinder(d = C, h = H - 20); translate([0, 0, 2]) cylinder(d = C - 3, h = H); }
piece("can lid", "bought", steel) translate([0, 0, H + 10]) rotate_extrude() polygon([[0, 0], [C/2 + 3, 0], [C/2 + 3, 8], [C/2 - 6, 12], [0, 14]]);
piece("cross bar", "bought", "#4a4e54") { translate([-R - 6, -14, H + 24]) cube([2*R + 12, 28, 10]); for (s = [-1, 1]) translate([s*(R + 4) - 4, -14, H - 34]) cube([8, 28, 60]); }
piece("gear box", "bought", "#d8342c") translate([0, 0, H + 34]) { cylinder(d = gear, h = 26); translate([0, 0, 26]) cylinder(d1 = gear, d2 = gear*0.6, h = 12); translate([0, -gear*0.3, 13]) rotate([90, 0, 0]) cylinder(d = 32, h = R*0.5); }
turns([0, 0, H + 47], [0, 1, 0]) { piece("crank", "bought", steel) translate([0, -R - 10, H + 47]) { translate([0, R + 10 - gear*0.3 - R*0.5 + 2, 0]) rotate([90, 0, 0]) cylinder(d = 12, h = R*0.5 + 20 - gear*0.3); rotate([0, 125, 0]) translate([0, -8, 0]) rotate([90, 0, 0]) linear_extrude(6) hull() { circle(d = 22); translate([0, crank]) circle(d = 18); } }
  piece("crank knob", "hardwood", "#7a4326") translate([crank*sin(125), -R - 24, H + 47 + crank*cos(125)]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [9, 0], [8, 8], [15, 24], [16, 44], [10, 58], [0, 60]]); }
