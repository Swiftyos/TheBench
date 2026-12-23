// Moccasins
// also: moccasin, soft leather shoes, leather slippers, deerskin shoes
// A soft leather shoe with a gathered seam round the toe, a fringed collar, a leather lace and a few beads. This is one of the pair: make the other as its mirror image.
place("floor");
foot = 258;       // how long the foot is
wide = 96;        // how wide the foot is
high = 66;        // how high it is at the ankle
fringe = 26;      // how long the fringe is
puckers = 15;     // how many gathers there are round the toe
bead = 9;         // how big the beads are
leather = 2;      // how thick the leather is
l = foot/2 + 6; w = wide/2 + leather; k = high/66; n = 40; tan = "#c98d4b"; dark = "#8a5527";
/* The shoe in slices from the ground up: how high, where its front is, where its back is, half its width. */
cuts = [[0, -l + 6, l - 5, w*0.9], [5*k, -l + 1, l - 1, w*0.98], [15*k, -l - 2, l + 1, w*1.04], [27*k, -l + 5, l, w*1.02], [39*k, -l*0.74, l - 3, w*0.95], [49*k, -l*0.42, l - 6, w*0.87], [58*k, -l*0.16, l - 8, w*0.8], [high, l*0.02, l - 9, w*0.76]]; m = len(cuts);
function shoe(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) let(q = cuts[j], s = sin(i*360/n)) [(q[3] + o)*cos(i*360/n)*(1 - 0.18*s), (q[1] + q[2])/2 + ((q[2] - q[1])/2 + o)*s, q[0] + (o < 0 ? (j == 0 ? -o : j == m - 1 ? 1 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
s0 = shoe(0); inside = shoe(-leather); s2 = shoe(leather); s3 = shoe(2.5);
module skin(p) polyhedron(p, faces);
module tongue(o) hull() { translate([0, -l*0.6]) circle(r = w*0.5 + o); translate([0, l*0.1]) circle(r = w*0.56 + o); }
module up(z) translate([0, 0, z]) linear_extrude(200) children();
module heel() translate([-200, l*0.02, 0]) cube([400, 400, 400]);
piece("shoe", "leather", tan) difference() { skin(s0); skin(inside); up(20*k) tongue(0); }
piece("top", "leather", "#e3b577") difference() { intersection() { skin(s0); up(20*k) tongue(-0.01); } skin(inside); }
piece("gathered seam", "leather", dark) difference() { intersection() { skin(s3); up(20*k) difference() { union() { tongue(1.5); for (i = [0 : puckers - 1]) let(a = 180 + (i + 0.5)*180/puckers) translate([w*0.5*cos(a), -l*0.6 + w*0.5*sin(a)]) rotate(a) translate([0, -1.8]) square([13, 3.6]); } tongue(-2.5); translate([-200, -l*0.06]) square(400); } } skin(s0); }
piece("collar", "leather", dark) difference() { intersection() { skin(s2); heel(); } skin(s0); translate([-200, -200, -1]) cube([400, 600, high - 15 + 1]); }
piece("fringe", "leather", "#e3b577") difference() { intersection() { skin(s2); heel(); translate([-200, -200, high - 15 - fringe]) cube([400, 600, fringe]); } skin(s0); for (i = [-13 : 13]) translate([0, l*0.45, high - 21 - fringe]) rotate(90 + i*9.5) translate([0, -1, 0]) cube([400, 2.4, fringe]); }
for (p = [[0, -0.5, "#d1344b"], [0, -0.7, "#d1344b"], [-0.2, -0.6, "#1f9aa0"], [0.2, -0.6, "#1f9aa0"], [0, -0.6, "#f4d35e"]]) let(y = p[1]*l) piece("bead", "bought", p[2]) difference() { translate([p[0]*l*0.62, y, lookup(y, [for (q = cuts) [q[1], q[0]]]) - (p[0] ? 1 : 0) + bead*0.3]) sphere(d = bead); skin(s0); }
piece("lace", "leather", dark) translate([0, l*0.02 - 5, high + 1]) { sphere(d = 8); for (s = [-1, 1]) { translate([s*14, 0, 4]) rotate([70, s*-14, 0]) scale([1.6, 1, 1]) rotate_extrude() translate([7, 0]) circle(d = 3.6); hull() { sphere(d = 4); translate([s*10, -22, -6]) sphere(d = 4); } } }
