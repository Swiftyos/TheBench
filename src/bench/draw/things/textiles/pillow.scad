// Cushion
// also: pillow, throw pillow, sofa cushion, scatter cushion, pillow cover
// A square cushion with a plump middle and pointed corners. The cover comes off the filling for washing.
place("floor");
width = 450;      // how wide it is
long = 450;       // how long it is
plump = 190;      // how thick it is in the middle
stripe = 44;      // how wide the stripes are
piping = 9;       // how thick the piping round the edge is
button = 44;      // how big the button in the middle is
cloth = 3;        // how thick the cover is
low = plump*0.42; n = 20; m = n + 1; dent = plump*0.1;
function edge(u, v, o) = [(width/2 - o)*u*(1 - 0.1*(1 - v*v)), (long/2 - o)*v*(1 - 0.1*(1 - u*u))];
puff = [for (i = [0 : n], j = [0 : n]) let(u = 2*i/n - 1, v = 2*j/n - 1) [u, v, pow((1 - pow(abs(u), 3))*(1 - pow(abs(v), 3)), 0.42), exp(-(u*u + v*v)/0.05)]];
function pad(o) = [for (s = [1, -1], q = puff) let(e = edge(q[0], q[1], o), h = (plump/2 - o)*q[2]) [e[0], e[1], s > 0 ? low + h - dent*q[3] : max(o, low - h)]];
function at(s, i, j) = i*m + j + (s < 0 && i > 0 && j > 0 && i < n && j < n ? m*m : 0);
skin = [for (i = [0 : n - 1], j = [0 : n - 1], s = [1, -1]) let(a = at(s, i, j), b = at(s, i, j + 1), c = at(s, i + 1, j + 1), d = at(s, i + 1, j), q = (i < n/2) == (j < n/2) ? [a, b, c, d] : [b, c, d, a]) s > 0 ? q : [q[3], q[2], q[1], q[0]]];
out = pad(0); in = pad(cloth);
module bar(y) translate([-width, y*stripe - stripe/2, low]) cube([2*width, stripe, plump]);
piece("front", "cotton", "#e76f51") difference() { polyhedron(out, skin); polyhedron(in, skin); translate([-width, -long, -1]) cube([2*width, 2*long, low + 1]); for (y = [-2, 0, 2]) bar(y); }
for (y = [-2, 0, 2]) piece("stripe", "cotton", "#fbe8c8") difference() { intersection() { polyhedron(out, skin); bar(y); } polyhedron(in, skin); }
piece("back", "cotton", "#264653") difference() { polyhedron(out, skin); polyhedron(in, skin); translate([-width, -long, low]) cube([2*width, 2*long, plump]); }
piece("filling", "foam", "#f6f3ea") polyhedron(in, skin);
rim = concat([for (i = [0 : n - 1]) [2*i/n - 1, -1]], [for (i = [0 : n - 1]) [1, 2*i/n - 1]], [for (i = [0 : n - 1]) [1 - 2*i/n, 1]], [for (i = [0 : n - 1]) [-1, 1 - 2*i/n]]); k = len(rim);
piece("piping cord", "rope", "#264653") polyhedron([for (a = [180 : 60 : 480], q = rim) let(e = edge(q[0], q[1], -piping/2*(1 + cos(a)))) [e[0], e[1], low + piping/2*sin(a)]],
  [for (j = [0 : 5], i = [0 : k - 1]) let(p = j*k, s = ((j + 1)%6)*k, b = (i + 1)%k) [p + i, s + i, s + b, p + b]]);
piece("covered button", "bought", "#264653") translate([0, 0, low + plump/2 - dent]) scale([1, 1, 0.32]) difference() { sphere(d = button); translate([0, 0, -button]) cube(2*button, center = true); }
