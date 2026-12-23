// Pet blanket
// also: dog blanket, cat blanket, puppy blanket, pet mat, blanket with paw prints
// A soft fleece with a bound edge and felt paw prints, for a sofa, a basket or the car. It lies loosely, in gentle waves.
place("floor");
wide = 760;       // how wide it is
deep = 560;       // how deep it is, front to back
wave = 16;        // how high the folds are
paw = 150;        // how big the paw prints are
edge = 34;        // how wide the bound edge is
cloth = 3;        // how thick the fleece is
nx = 28; ny = 20; teal = "#2f7f86"; mustard = "#f2b134"; cream = "#fbf1dc";
/* How high the cloth lies above the floor at x, y. */
function up(x, y) = wave*0.5*(1 + 0.62*sin(x*0.62 + y*0.34) + 0.38*sin(y*0.83 - x*0.21));
function sheet(a, b) = concat([for (j = [0 : ny], i = [0 : nx]) let(x = (i/nx - 0.5)*wide, y = (j/ny - 0.5)*deep) [x, y, up(x, y) + b]], [for (j = [0 : ny], i = [0 : nx]) let(x = (i/nx - 0.5)*wide, y = (j/ny - 0.5)*deep) [x, y, up(x, y) + a]]);
N = nx + 1; M = N*(ny + 1);
sides = concat([for (j = [0 : ny - 1], i = [0 : nx - 1]) let(p = j*N + i) [p, p + N, p + N + 1, p + 1]], [for (j = [0 : ny - 1], i = [0 : nx - 1]) let(p = M + j*N + i) [p, p + 1, p + N + 1, p + N]],
  [for (i = [0 : nx - 1]) [i, i + 1, M + i + 1, M + i]], [for (i = [0 : nx - 1]) let(p = ny*N + i) [p + 1, p, M + p, M + p + 1]], [for (j = [0 : ny - 1]) let(p = j*N) [p + N, p, M + p, M + p + N]], [for (j = [0 : ny - 1]) let(p = j*N + nx) [p, p + N, M + p + N, M + p]]);
fleece = sheet(0, cloth); patch = sheet(cloth, cloth + 2);
module inner() translate([-wide/2 + edge, -deep/2 + edge, -99]) cube([wide - 2*edge, deep - 2*edge, 300]);
piece("fleece", "fleece", teal) intersection() { polyhedron(fleece, sides); inner(); }
piece("bound edge", "cotton", mustard) difference() { polyhedron(fleece, sides); inner(); }
spots = [[-0.24, -0.16, 18], [0.08, 0.16, -10], [0.3, -0.18, 24]]; toes = [[-0.36, 0.1, 14], [-0.13, 0.31, 4], [0.13, 0.31, -4], [0.36, 0.1, -14]];
for (s = spots) { piece("paw", "felt", cream) print_(s) translate([0, -paw*0.12]) scale([1.15, 0.9]) circle(r = paw*0.24); for (q = toes) piece("toe", "felt", cream) print_(s) translate([q[0]*paw, q[1]*paw]) rotate(q[2]) scale([0.78, 1.1]) circle(r = paw*0.12); }
module print_(s) intersection() { polyhedron(patch, sides); translate([s[0]*wide, s[1]*deep, -9]) linear_extrude(200) rotate(s[2]) children(); }
