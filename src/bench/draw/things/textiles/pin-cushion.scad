// Pin cushion
// also: pincushion, tomato pin cushion, sewing pin holder, needle cushion
// A plump cloth tomato, packed tight, that holds pins and needles safely by their points.
place("desk");
wide = 105;       // how wide the tomato is
high = 72;        // how high the tomato is
wedges = 8;       // how many bulges there are
pins = 7;         // how many pins there are
pin = 34;         // how far the pins stick out
leaf = 40;        // how long the green leaves are
cloth = 3;        // how thick the cloth is
r = wide/2; n = wedges*6; m = 9; green = "#3f8f4f"; heads = ["#ffd23f", "#4d8fd1", "#ffffff", "#ef476f", "#37b36b"];
/* Rings from the bottom to the top. The bulges are deepest at the middle, and the top dips in. */
rows = [for (j = [0 : m]) let(a = -78 + j*(78 + 74)/m) [cos(a), high*(0.5 + 0.5*sin(a)/sin(78))]];
function skin(o) = [for (q = rows, i = [0 : n - 1]) let(b = i*360/n, w = (r + o)*q[0]*(1 - 0.075*(1 - abs(sin(b*wedges/2)))*(0.4 + 0.6*q[0]))) [w*cos(b), w*sin(b), high/2 + (q[1] - high/2)*(high/2 + o)/(high/2)]];
sides = concat([for (i = [0 : n - 1]) [n*(m + 1), i, (i + 1)%n]], [for (j = [0 : m - 1], i = [0 : n - 1]) let(p = j*n, k = (i + 1)%n) [p + i, p + n + i, p + n + k, p + k]], [for (i = [0 : n - 1]) [n*(m + 1) + 1, m*n + (i + 1)%n, m*n + i]]);
out = concat(skin(0), [[0, 0, 0], [0, 0, high*0.9]]); in = concat(skin(-cloth), [[0, 0, cloth], [0, 0, high*0.9 - cloth]]);
piece("cover", "cotton", "#e2382f") difference() { polyhedron(out, sides); polyhedron(in, sides); }
piece("filling", "foam", "#fdfbf6") polyhedron(in, sides);
/* A green star of leaves lies over the top. */
piece("leaves", "felt", green) difference() { intersection() { translate([0, 0, 2.5]) polyhedron(out, sides); translate([0, 0, high*0.5]) linear_extrude(high) polygon([for (i = [0 : 11]) (i%2 ? 0.3 : 1)*leaf*[cos(i*30), sin(i*30)]]); } polyhedron(out, sides); }
piece("stalk", "felt", "#2f6f3c") translate([0, 0, high*0.9 + 2.6]) cylinder(d1 = 13, d2 = 10, h = 14);
for (i = [0 : pins - 1]) let(b = 20 + i*360/pins, t = 40 + 14*(i%3)) piece(i%2 ? "pin" : "pin", "bought", heads[i%5]) translate([0, 0, high*0.45]) rotate([0, t, b]) { cylinder(d = 1.4, h = r*(0.8 + 0.1*(t > 50 ? 1 : 0)) + pin); translate([0, 0, r*(0.8 + 0.1*(t > 50 ? 1 : 0)) + pin]) sphere(d = 7); }
