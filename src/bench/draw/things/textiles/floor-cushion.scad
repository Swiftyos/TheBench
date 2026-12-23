// Floor cushion
// also: pouffe, pouf, round cushion, meditation cushion, footstool cushion, floor pillow
// A fat round cushion sewn from wedges in two colours, with a button on top and a handle to carry it by.
place("floor");
across = 560;     // how wide it is
high = 250;       // how high it is
pairs = 6;        // how many wedges of each colour there are
puffy = 16;       // how much each wedge puffs out
button = 90;      // how big the button on top is
cloth = 3;        // how thick the cloth is
holds(90, "somebody sitting on it", "filling");
n = 2*pairs; w = 360/n; k = 6; c = button*0.3; r = across/2 - puffy;
side = [for (t = [90 : -15 : -90]) [pow(abs(cos(t)), 0.55), (t < 0 ? -1 : 1)*pow(abs(sin(t)), 0.8)]];
function ring(o, p) = [for (q = side) [c + (r - c - o + p)*q[0], max(o, high/2 + (high/2 - o)*q[1]*((q[1] < 0 ? 1.1 : 0.97) + 0.03*p/max(1, puffy)))]];
function around(o) = [for (i = [0 : k], q = ring(o, puffy*sin(180*i/k))) [q[0]*cos(i*w/k), q[0]*sin(i*w/k), q[1]]];
out = around(0); in = around(cloth); m = len(side);
faces = concat([[for (i = [0 : m - 1]) i]], [for (j = [0 : k - 1], i = [0 : m - 1]) let(p = j*m, q = (i + 1)%m) [p + i, p + m + i, p + m + q, p + q]], [[for (i = [m - 1 : -1 : 0]) k*m + i]]);
for (i = [0 : n - 1]) rotate(i*w - 90) piece("wedge", "canvas", i%2 ? "#f4a259" : "#5b8e7d") difference() { polyhedron(out, faces); polyhedron(in, faces); }
piece("filling", "foam", "#f6f3ea") for (i = [0 : n - 1]) rotate(i*w - 90) polyhedron(in, faces);
piece("button", "canvas", "#bc4b51") translate([0, 0, high]) { scale([1, 1, 0.3]) difference() { sphere(d = button); translate([0, 0, -button]) cube(2*button, center = true); } translate([0, 0, -40]) cylinder(r = c, h = 40.1); }
piece("handle", "canvas", "#bc4b51") rotate(-90 - w*1.5) translate([r + puffy, 0, high*0.52]) rotate([0, 0, 90]) linear_extrude(38, center = true) difference() { polygon([[-95, 0], [95, 0], [95, -3], [62, -3], [40, -24], [-40, -24], [-62, -3], [-95, -3]]); polygon([[-60, 1], [60, 1], [60, -1], [39, -21], [-39, -21], [-60, -1]]); }
