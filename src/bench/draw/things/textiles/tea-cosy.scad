// Tea cosy
// also: teapot cosy, tea cozy, teapot cover, knitted tea cosy
// A knitted hat that keeps a teapot warm. It has a gap at each side for the spout and the handle, and a pom-pom on top.
place("desk");
wide = 200;       // how wide it is
high = 165;       // how high it is, without the pom-pom
stripes = 7;      // how many stripes there are
gap = 46;         // how wide the gaps at the sides are
pompom = 58;      // how big the pom-pom is
knit = 3;         // how thick the knitting is
r = wide/2; n = 64; colours = ["#d1495b", "#f7ead0", "#2f7f86", "#f2b134"]; z0 = 6; h = high - z0;
/* How wide it is at each height, from the bottom to the top. */
shape = [[0, 0.94], [0.2, 1], [0.45, 0.98], [0.65, 0.86], [0.8, 0.66], [0.92, 0.38], [1, 0.12]];
function at(t) = r*lookup(t, shape);
module ring(a, b, o) polyhedron([for (j = [0 : 3], i = [0 : n - 1]) let(t = j == 0 || j == 3 ? a : b, q = at(t) - (j > 1 ? knit : 0) + (j < 2 && i%4 < 2 ? 1.6 : 0)) [q*cos(i*360/n), q*sin(i*360/n), z0 + h*t]], [for (j = [0 : 3], i = [0 : n - 1]) let(p = j*n, s = ((j + 1)%4)*n, k = (i + 1)%n) [p + i, s + i, s + k, p + k]]);
/* The gaps, seen from the side: round at the top, just above where the spout and the handle join. */
module gaps() for (s = [-1, 1]) translate([s*r, 0, 0]) rotate([90, 0, 90]) linear_extrude(r*1.1, center = true) hull() { translate([0, z0 - 9]) square([gap, 1], center = true); translate([0, high*0.52]) circle(d = gap); }
for (i = [0 : stripes - 1]) piece("stripe", "wool", colours[i%4]) difference() { ring(i/stripes, (i + 1)/stripes); gaps(); }
piece("pom-pom", "yarn", "#f2b134") difference() { translate([0, 0, high + pompom*0.42]) sphere(d = pompom); translate([0, 0, 0]) cylinder(d = wide, h = high); }
white = "#e9f0f2"; b = r - knit - 3;
piece("teapot", "bought", white) { hull() { cylinder(r = b*0.56, h = 4); translate([0, 0, high*0.36]) scale([1, 1, 0.72]) sphere(r = b*0.92); }
  hull() { translate([-b*0.82, 0, high*0.3]) sphere(d = gap*0.62); translate([-r - 34, 0, high*0.56]) sphere(d = gap*0.42); }
  hull() { translate([-r - 34, 0, high*0.56]) sphere(d = gap*0.42); translate([-r - 48, 0, high*0.7]) sphere(d = gap*0.36); }
  translate([b*0.86, 0, high*0.4]) rotate([90, 0, 0]) rotate(-90) rotate_extrude(angle = 180) translate([high*0.25, 0]) circle(d = gap*0.32); }
