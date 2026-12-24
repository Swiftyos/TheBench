// Curtains
// also: drapes, pair of curtains, window curtains, curtain rail, drapery
// Two pleated curtains that hang from rings on a wooden pole. A band holds each one back to let the light in.
place("wall");
opening = 1300;   // how wide the pole is
high = 1500;      // how high the curtains are
pleats = 7;       // how many pleats there are in each curtain
gather = 0.38;    // how narrow the band pulls each curtain, 1 is not at all
hem = 90;         // how high the coloured hem is
pole = 25;        // how thick the pole is
cloth = 3;        // how thick the cloth is
w = opening*0.42; n = pleats*8; rr = pole/2 + 9; tie = high*0.42; zp = high + rr + 2;
wide = [[0, 0.74], [hem, 0.72], [tie*0.55, 0.62], [tie*0.85, gather + 0.1], [tie, gather], [tie*1.15, gather + 0.08], [tie*1.5, 0.7], [tie*1.9, 0.93], [high, 1]];
function line(z, t) = let(k = lookup(z, wide)) [w*k*t, (z > high - 1 ? 16 : 22)*sin(360*pleats*t)*(1.25 - 0.4*k)];
function ring(z) = let(c = [for (i = [0 : n]) line(z, i/n)], u = [for (i = [0 : n]) let(a = c[max(0, i - 1)], b = c[min(n, i + 1)], d = b - a) [-d[1], d[0]]/norm(d)*cloth/2])
  concat([for (i = [0 : n]) [each c[i] - u[i], z]], [for (i = [n : -1 : 0]) [each c[i] + u[i], z]]);
module skin(P) { m = len(P); k = len(P[0]); e = (m - 1)*k; polyhedron([for (r = P) each r], concat([for (i = [0 : n - 1]) [i, i + 1, k - 2 - i, k - 1 - i]], [for (j = [0 : m - 2], i = [0 : k - 1]) let(p = j*k, q = (i + 1)%k) [p + i, p + k + i, p + k + q, p + q]], [for (i = [0 : n - 1]) [e + k - 1 - i, e + k - 2 - i, e + i + 1, e + i]])); }
for (s = [0, 1]) mirror([s, 0, 0]) {
  translate([-opening/2 + 30, 0, 0]) {
    piece("curtain", "linen", "#5fa8a0") skin([for (q = wide) if (q[0] >= hem) ring(q[0])]);
    piece("hem", "linen", "#f2e3c6") skin([ring(0), ring(hem)]);
    piece("tie band", "linen", "#e07a3f") translate([w*gather/2, 0, tie - 28]) linear_extrude(56) let(a = w*gather/2 + 2, b = 22*(1.25 - 0.4*gather) + 3) difference() { scale([1, (b + 3)/(a + 3)]) circle(r = a + 3); scale([1, b/a]) circle(r = a); }
    for (i = [0 : pleats - 1]) piece("ring", "bought", "#c9a227") translate([w*(i + 0.5)/pleats, 0, zp]) rotate([0, 90, 0]) rotate_extrude() translate([rr, 0]) circle(d = 4);
  }
  piece("end knob", "hardwood", "#8a5a33") translate([-opening/2, 0, zp]) rotate([0, -90, 0]) { cylinder(d = pole*1.5, h = 8); translate([0, 0, 8 + pole*0.8]) sphere(d = pole*2); }
  piece("bracket", "bought", "#c9a227") translate([-opening/2 + 14, 0, zp]) { rotate([0, 90, 0]) difference() { cylinder(d = pole + 8, h = 12, center = true); cylinder(d = pole, h = 20, center = true); } translate([-5, pole/2 + 3, -5]) cube([10, 62, 10]); translate([0, pole/2 + 65, 0]) rotate([-90, 0, 0]) cylinder(d = 50, h = 5); }
}
piece("pole", "hardwood", "#8a5a33") translate([0, 0, zp]) rotate([0, 90, 0]) cylinder(d = pole, h = opening, center = true);
