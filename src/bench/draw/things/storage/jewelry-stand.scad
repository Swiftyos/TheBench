// Jewelry stand
// also: jewellery stand, necklace holder, earring holder, necklace tree, jewelry tree, bracelet stand
// Two crossbars on a post for necklaces and bracelets, with a shallow dish at the bottom for rings.
place("desk");
height = 320;     // how high the post is
arm = 230;        // how long the top bar is
base = 150;       // how wide the base is
bars = 2;         // how many bars there are
bar = 15;         // how thick the bars are
necklaces = 4;    // how many necklaces there are
holds(1, "necklaces and bracelets", "crossbar");
cols = ["#e6b422", "#d1495b", "#3a8fb7", "#66a182", "#8f5aa0"]; foot = 27; zb = height - 14; g = arm/(necklaces + 0.4);
piece("base", "hardwood", "#a9713b") rotate_extrude() polygon([[0, 0], [base/2 - 3, 0], [base/2, 4], [base/2, foot - 4], [base/2 - 3, foot], [base/2 - 9, foot], [base/2 - 18, foot - 12], [24, foot - 12], [18, foot], [0, foot]]);
piece("post", "hardwood", "#c98f52") translate([0, 0, foot - 12]) cylinder(d = 18, h = height - foot + 12 - 1);
piece("post knob", "hardwood", "#c98f52") translate([0, 0, height - 1]) scale([1, 1, 0.8]) sphere(d = 30);
for (i = [0 : bars - 1]) { l = arm*(i ? 0.66 : 1); z = zb - i*height*0.34 - 12; piece("crossbar", "hardwood", "#c98f52") translate([0, 0, z]) rotate([0, 90, 0]) cylinder(d = bar, h = l, center = true); for (s = [-1, 1]) piece("end knob", "hardwood", "#a9713b") translate([s*(l/2 + 3), 0, z]) sphere(d = bar + 7); }
for (i = [0 : necklaces - 1]) { x = (i - (necklaces - 1)/2)*g; u = min(13, g*0.3); dx = abs(x) < 26 ? (x < 0 ? -26 : 26) : x; drop = 100 + ((i*37) % 60); z = zb - 12; r = bar/2 + 1.6; p = concat([for (k = [0 : 14]) [dx + u*cos(k*180/14), -r, z - drop*sin(k*180/14)]], [for (a = [30 : 30 : 150]) [dx - u, -r*cos(a), z + r*sin(a)]], [for (k = [0 : 4]) [dx - u + k*u/2, r, z - 8*sin(k*45)]], [for (a = [150 : -30 : 30]) [dx + u, -r*cos(a), z + r*sin(a)]]);
  piece("bead necklace", "bought", cols[i % 5]) for (k = [0 : len(p) - 1]) { a = p[k]; b = p[(k + 1) % len(p)]; hull() { translate(a) sphere(d = 3, $fn = 6); translate(b) sphere(d = 3, $fn = 6); } translate(a) sphere(d = 7, $fn = 8); if (norm(b - a) > 9) translate((a + b)/2) sphere(d = 7, $fn = 8); } }
for (s = [-1, 1]) piece("bangle", "bought", s > 0 ? "#e6b422" : "#d1495b") translate([s*arm*0.2, 0, zb - height*0.34 - 12 + bar/2 - 32 + 2.5 - 2.6]) rotate([90, 0, s*12]) rotate_extrude() translate([32, 0]) circle(d = 5, $fn = 10);
for (a = [30, 150, 265]) piece("ring", "bought", "#e6b422") rotate(a) translate([base/2 - 36, 0, foot - 12]) rotate_extrude() translate([9, 1.8]) circle(d = 3.6, $fn = 10);
