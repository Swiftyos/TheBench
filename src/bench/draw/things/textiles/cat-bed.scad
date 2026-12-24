// Cat bed
// also: pet bed, round cat bed, dog bed, kitten bed, doughnut bed
// A round bed with a fat soft edge to curl up in, low at the front so a cat can step in, and a cushion that lifts out to be washed.
place("floor");
wide = 480;       // how wide it is
high = 160;       // how high the back is
dip = 60;         // how far the front dips down
edge = 100;       // how fat the soft edge is
cushion = 60;     // how thick the cushion is
paw = 120;        // how big the paw print is
cloth = 3;        // how thick the cloth is
n = 48; s = 12; R = wide/2 - edge/2; grey = "#5f7d95"; cream = "#f6ead2"; f = edge/2;
/* The edge is a fat ring. Its top goes down towards the front, which is at -90 degrees. */
function tall(a) = (high - dip*pow(max(0, -sin(a)), 2))/2;
function ring(o) = [for (i = [0 : n - 1]) let(a = i*360/n, h = tall(a)) for (k = [0 : s - 1]) let(b = k*360/s, q = R + (f + o)*cos(b)*(1 + 0.03*(i%4 < 2 ? 1 : -1))) [q*cos(a), q*sin(a), h + (h + o)*sin(b)]];
sides = [for (i = [0 : n - 1], k = [0 : s - 1]) let(p = i*s, q = ((i + 1)%n)*s, b = (k + 1)%s) [p + k, p + b, q + b, q + k]];
out = ring(0); in = ring(-cloth);
module quarter(i) rotate(i*60 - 30) linear_extrude(2*high) polygon([[0, 0], for (a = [0 : 15 : 60]) wide*[cos(a), sin(a)]]);
for (i = [0 : 5]) piece("edge cover", "fleece", i%2 ? grey : "#7d9bb3") intersection() { difference() { polyhedron(out, sides); polyhedron(in, sides); } quarter(i); }
piece("edge filling", "foam", "#fdfbf6") polyhedron(in, sides);
module pad(o) difference() { hull() { translate([0, 0, 8]) cylinder(r = R + f, h = cushion - 26); translate([0, 0, cushion - 20]) scale([1, 1, 0.12]) sphere(r = R*0.9); translate([0, 0, 0.5 + 0.5]) cylinder(r = R, h = 1); } polyhedron(out, sides); }
piece("cushion", "fleece", cream) pad(0);
module print() { translate([0, -paw*0.12]) scale([1.15, 0.9]) circle(r = paw*0.24); for (q = [[-0.36, 0.12, 14], [-0.13, 0.33, 4], [0.13, 0.33, -4], [0.36, 0.12, -14]]) translate([q[0]*paw, q[1]*paw]) rotate(q[2]) scale([0.78, 1.1]) circle(r = paw*0.12); }
for (i = [0 : 4]) piece(i ? "paw toe" : "paw pad", "felt", "#e4807a") difference() { translate([0, 0, cushion*0.5]) linear_extrude(cushion*0.62) if (i == 0) translate([0, -paw*0.12]) scale([1.15, 0.9]) circle(r = paw*0.24); else let(q = [[-0.36, 0.12, 14], [-0.13, 0.33, 4], [0.13, 0.33, -4], [0.36, 0.12, -14]][i - 1]) translate([q[0]*paw, q[1]*paw]) rotate(q[2]) scale([0.78, 1.1]) circle(r = paw*0.12); pad(0); }
