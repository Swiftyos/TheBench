// Sandals
// also: sandal, leather sandals, summer shoes, strappy sandals, beach shoes
// An open shoe: a cork footbed on a rubber sole, held on by two straps over the toes and one round the heel. This is one of the pair: make the other as its mirror image.
place("floor");
foot = 262;       // how long the foot is
wide = 98;        // how wide the foot is
strap = 34;       // how wide the toe straps are
heel = 20;        // how wide the heel strap is
cork = 16;        // how thick the footbed is
sole = 9;         // how thick the rubber sole is
leather = 3;      // how thick the leather is
l = foot/2 + 4; w = wide/2; n = 40; tan = "#a8642f";
/* The foot that wears it, in slices from the footbed up: how high, where its front is, where its back is, half its width. */
cuts = [[0, -l, l, w], [14, -l, l, w], [26, -l + 8, l - 1, w*0.97], [38, -l*0.72, l - 4, w*0.92], [50, -l*0.4, l - 8, w*0.85], [63, -l*0.14, l - 11, w*0.76], [78, l*0.06, l - 13, w*0.68], [96, l*0.16, l - 13, w*0.62]]; m = len(cuts);
function shape(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) let(q = cuts[j], s = sin(i*360/n)) [(q[3] + o)*cos(i*360/n)*(1 - 0.18*s), (q[1] + q[2])/2 + ((q[2] - q[1])/2 + o)*s, q[0] - cork + (j == 0 ? -1 : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
s0 = shape(0); s3 = shape(leather); s6 = shape(leather + 3);
module skin(p) translate([0, 0, sole + cork]) polyhedron(p, faces);
module print(o) polygon([for (i = [0 : n - 1]) let(s = sin(i*360/n)) [(w + o)*cos(i*360/n)*(1 - 0.18*s), (l + o)*s]]);
/* Three slices of space, each as wide as its strap: over the toes, over the instep, and round the heel. */
module band(i) { if (i == 0) translate([-200, -l*0.62 - strap/2, sole]) cube([400, strap, 300]); if (i == 1) translate([0, -l*0.19, sole]) rotate([-10, 0, 0]) translate([-200, -strap/2, -60]) cube([400, strap, 300]);
  if (i == 2) translate([0, l*0.02, sole + cork + 24]) rotate([11, 0, 0]) translate([-200, -8, -heel/2]) cube([400, 400, heel]); }
module above() translate([-300, -300, sole]) cube([600, 600, 300]);
piece("sole", "rubber", "#3a3f44") linear_extrude(sole) print(leather + 1);
piece("footbed", "cork", "#cfa26d") translate([0, 0, sole]) linear_extrude(cork) print(0);
module strap_(i) difference() { intersection() { skin(s3); band(i); above(); } skin(s0); translate([0, 0, sole]) linear_extrude(cork) print(0); }
piece("toe strap", "leather", tan) strap_(0);
piece("instep strap", "leather", tan) strap_(1);
piece("heel strap", "leather", "#1f7a8c") difference() { strap_(2); band(1); }
for (i = [0, 1]) piece("buckle", "bought", "#d9b13b") difference() { intersection() { skin(s6); translate([-w*0.62, i ? -l*0.19 + 9 : -l*0.62, sole + 44 + 12*i]) rotate([i ? -10 : 0, -38, 0]) linear_extrude(60, center = true) { difference() { square([26, strap + 9], center = true); square([17, strap], center = true); } square([22, 3.5], center = true); } } skin(s3); }
