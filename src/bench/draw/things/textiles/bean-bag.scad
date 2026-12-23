// Bean bag
// also: bean bag chair, beanbag, sack chair, floor seat
// A big soft seat sewn from six panels and filled with light beads. It gives way in front and holds your back behind.
place("floor");
wide = 860;       // how wide it is
high = 780;       // how high the back is
lean = 250;       // how far back the top is
panels = 6;       // how many panels there are
patch = 90;       // how big the round patch at the top is
cloth = 3;        // how thick the cloth is
holds(90, "somebody sitting in it", "panel");
g = wide/880; f = high/790; b = lean/250; n = 8*panels;
shape = [[0, 330, 330, 0], [30, 392, 390, 0], [80, 425, 425, 0], [140, 440, 440, 0], [200, 440, 438, 5], [250, 432, 425, 15], [300, 416, 395, 34], [345, 394, 350, 65], [390, 366, 296, 100], [440, 333, 243, 138], [500, 291, 195, 176], [560, 246, 155, 206], [620, 200, 122, 227], [680, 152, 91, 241], [730, 109, 66, 248], [770, 70, 43, 250], [790, 44, 28, 250]];
way = [for (i = [0 : n]) [cos(90 + i*360/n), sin(90 + i*360/n)]];
function ring(q, o, i0, i1) = let(x = q[1]*g - o, y = q[2]*g - o, z = q[0] == 0 ? o : q[0]*f - (q[0] == 790 ? o : 0), c = q[3]*b) [for (i = [i0 : i1]) [x*way[i][0], c + y*way[i][1], z]];
function faces(m, n) = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
core = [for (q = shape) each ring(q, cloth, 0, n - 1)]; whole = faces(17, n); wedge = faces(17, 10);
for (k = [0 : panels - 1]) piece("panel", "canvas", k%2 ? "#e4572e" : "#f3a712") difference() { polyhedron([for (q = shape) each concat([[0, q[3]*b, q[0]*f]], ring(q, 0, k*8, k*8 + 8))], wedge); polyhedron(core, whole); }
piece("filling", "foam", "#fbfaf5") polyhedron(core, whole);
piece("top patch", "canvas", "#7a2e1d") translate([0, 250*b, high]) scale([1, 0.7, 1]) cylinder(d = patch, h = 3);
piece("carry loop", "canvas", "#7a2e1d") translate([0, 250*b, high + 3]) rotate([90, 0, 0]) linear_extrude(24, center = true) difference() { scale([1, 1.5]) circle(r = patch*0.36); scale([1, 1.5]) circle(r = patch*0.36 - 3); translate([-patch, -2*patch]) square(2*patch); }
