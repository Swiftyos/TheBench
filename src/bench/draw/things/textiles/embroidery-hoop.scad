// Embroidery hoop
// also: embroidery ring, hoop art, stitched picture, cross stitch hoop, needlework hoop
// Two wooden rings that fit one inside the other hold the cloth tight while you sew. A screw at the top pulls the outer one shut. This one hangs up as a picture of flowers.
place("wall");
across = 200;     // how wide the hoop is
deep = 10;        // how deep the rings are
ring = 6;         // how thick each ring is
flower = 52;      // how big the flowers are
petals = 8;       // how many petals each flower has
stem = 3;         // how thick the sewn stems are
r = across/2; f = flower/2; k = r/100; white = "#fbf6ea"; green = "#4d9a5b";
module flat(z, h) translate([0, -z, r + ring]) rotate([90, 0, 0]) linear_extrude(h) children();
piece("inner ring", "wood", "#e8c78d") flat(0, deep) difference() { circle(r = r - 1.5); circle(r = r - 1.5 - ring); }
piece("cloth", "linen", white) { flat(deep, 1.5) circle(r = r); flat(3, deep - 3) difference() { circle(r = r); circle(r = r - 1.5); } }
piece("outer ring", "wood", "#d9ad68") flat(0, deep + 1.5) difference() { circle(r = r + ring); circle(r = r); translate([-3.5, 0]) square([7, 2*r]); }
for (s = [-1, 1]) piece("clamp block", "bought", "#d9b13b") flat(1, deep - 2) translate([s > 0 ? 3.5 : -10.5, r + ring - 1]) square([7, 17]);
piece("clamp screw", "bought", "#c9a02c") translate([0, -deep/2, 2*r + 2*ring + 9]) rotate([0, 90, 0]) { cylinder(d = 4, h = 34, center = true); translate([0, 0, 13]) cylinder(d = 13, h = 7); translate([0, 0, -15]) cylinder(d = 8, h = 4); }
/* Sewn on the front: stems first, then leaves, then three flowers. */
heads = [[0, 30*k, "#e4344f", 1], [-46*k, 2*k, "#f2a93b", 0.8], [46*k, -4*k, "#3f7fd1", 0.8]];
function bend(q, t) = [q[0]*(1 - t)*(1 - t*0.4), q[1]*(1 - t) - 70*k*t];
module blooms(o) for (q = heads) translate([q[0], q[1]]) for (i = [0 : petals - 1]) rotate(i*360/petals) translate([0, f*q[3]*0.62]) scale([0.44, 1]) circle(r = f*q[3]*0.52 + o);
piece("stems", "yarn", green) flat(deep + 1.5, 2) difference() { for (q = heads, i = [0 : 7]) hull() { translate(bend(q, i/8)) circle(d = stem); translate(bend(q, (i + 1)/8)) circle(d = stem); } blooms(0.01); }
for (q = heads) translate([0, 0, 0]) { piece("petals", "yarn", q[2]) flat(deep + 1.5, 3) translate([q[0], q[1]]) difference() { for (i = [0 : petals - 1]) rotate(i*360/petals) translate([0, f*q[3]*0.62]) scale([0.44, 1]) circle(r = f*q[3]*0.52); circle(r = f*q[3]*0.26); }
  piece("flower middle", "yarn", "#ffd84d") flat(deep + 1.5, 4) translate([q[0], q[1]]) circle(r = f*q[3]*0.26); }
for (q = [[-24, -34, 48], [25, -38, -46], [-14, -58, 62], [15, -60, -60]]) piece("leaf", "yarn", "#7dbb6d") flat(deep + 1.5, 2.6) difference() { translate([q[0]*k, q[1]*k]) rotate(q[2]) scale([0.42, 1]) circle(r = 15*k); for (p = heads, i = [0 : 7]) hull() { translate(bend(p, i/8)) circle(d = stem + 0.02); translate(bend(p, (i + 1)/8)) circle(d = stem + 0.02); } blooms(0.01); }
