// Tutu
// also: ballet dress, ballet tutu, ballet skirt, tulle skirt, dance dress
// A satin top with thin straps, sewn to layers of stiff net that stand straight out from the hips. A bow hides the join.
place("body");
waist = 620;      // how far it is round the waist
bust = 780;       // how far it is round the bust
long = 230;       // how far the net sticks out
layers = 5;       // how many layers of net there are
waves = 15;       // how many waves go round
wave = 13;        // how high each wave is
top = 360;        // how long the top is, from the waist to the shoulder
net = 2;          // how thick the net is
w = waist/5.62; b = bust/5.62; n = 48; m = waves*5; hip = 60; gap = 13; z0 = (layers - 1)*gap + wave + 60; satin = "#e56b9b"; deep = "#b93a72"; pinks = ["#ffe3ee", "#ffc4da", "#ff9fc2"];
rows = [[-hip, w*1.12, w*0.94], [0, w, w*0.78], [top*0.2, w*1.05, w*0.82], [top*0.47, b, b*0.76], [top*0.66, b*1.01, b*0.68], [top*0.82, b*1.02, b*0.52], [top*0.9, b*0.98, b*0.45], [top*0.96, b*0.84, b*0.4], [top, b*0.6, b*0.36]]; k = len(rows);
function loft(o) = [for (j = [0 : k - 1], i = [0 : n - 1]) [(rows[j][1] + o)*cos(i*360/n), (rows[j][2] + o)*sin(i*360/n), z0 + rows[j][0] + (o < 0 ? (j == 0 ? -2 : j == k - 1 ? 2 : 0) : 0)]];
sides = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : k - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (k - 1)*n + i]]);
out = loft(0); in = loft(-3); over = loft(2.5);
/* Above the chest only two straps are left, and the front edge dips like a heart. */
module cut() translate([0, 0, z0 + top*0.62]) rotate([90, 0, 0]) linear_extrude(600, center = true) difference() { translate([-300, -40]) square([600, 400]); for (s = [-1, 1]) { translate([s*b*0.5, -40]) scale([1, 0.62]) circle(r = b*0.56); translate([s*b*0.72 - 8, -60]) square([16, 400]); } }
piece("top", "silk", satin) difference() { polyhedron(out, sides); polyhedron(in, sides); cut(); }
piece("sash", "ribbon", deep) difference() { intersection() { polyhedron(over, sides); translate([-300, -300, z0 - 4]) cube([600, 600, 30]); } polyhedron(out, sides); }
/* Each layer is a wavy ring. The top one is the widest and the palest. */
function layer(q, o) = [for (t = [0, 0.5, 1], i = [0 : m - 1]) let(a = i*360/m, l = t*long*(1 - 0.05*q)) [(w*1.06 + l)*cos(a), (w*0.88 + l)*sin(a), z0 - 24 - q*gap*(0.55 + 0.45*t) - 16*t*t + wave*t*t*sin(a*waves + q*25) + o]];
N = 3*m; faces = concat([for (j = [0, 1], i = [0 : m - 1]) let(p = j*m, c = (i + 1)%m) [p + i, p + c, p + m + c, p + m + i]], [for (j = [0, 1], i = [0 : m - 1]) let(p = N + j*m, c = (i + 1)%m) [p + i, p + m + i, p + m + c, p + c]], [for (i = [0 : m - 1]) let(c = (i + 1)%m) [i, N + i, N + c, c]], [for (i = [0 : m - 1]) let(c = (i + 1)%m, p = 2*m) [p + i, p + c, N + p + c, N + p + i]]);
for (q = [0 : layers - 1]) piece("net layer", "net", pinks[q%3]) difference() { polyhedron(concat(layer(q, net), layer(q, 0)), faces); polyhedron(out, sides); }
piece("bow", "ribbon", deep) translate([0, -w*0.8 - 8, z0 + 12]) { cube([16, 13, 18], center = true); for (s = [-1, 1]) translate([s*31, -1, 2]) rotate([90, s*10, 0]) linear_extrude(9, center = true) difference() { scale([1.5, 1]) circle(r = 19); scale([1.5, 1]) circle(r = 15.5); } }
