// Skirt
// also: midi skirt, flared skirt, pleated skirt, circle skirt
// A flared skirt that falls in soft folds from a waistband, with a button at the side.
place("body");
waist = 720;      // how far it is round the waist
length = 560;     // how long it is
flare = 2.3;      // how much wider the hem is than the waist
folds = 11;       // how many folds there are
band = 45;        // how high the waistband is
cloth = 3;        // how thick the cloth is
r = waist/2/PI;
module cone(o, n = folds*12) { m = 9; polyhedron(
  concat([for (j = [0 : m - 1], i = [0 : n - 1]) let(q = 1 - j/(m - 1), k = r*(1 + (flare - 1)*pow(q, 0.8))*(1 + 0.11*pow(q, 0.7)*cos(i*360*folds/n)) + o) [1.12*k*cos(i*360/n), 0.88*k*sin(i*360/n), (length - band)*(1 - q) + (o < 0 ? (j == 0 ? -1 : j == m - 1 ? 1 : 0) : 0)]], [[0, 0, o < 0 ? -1 : 0], [0, 0, length - band + (o < 0 ? 1 : 0)]]),
  concat([for (i = [0 : n - 1]) [m*n, i, (i + 1)%n]], [for (j = [0 : m - 2], i = [0 : n - 1]) [j*n + i, j*n + n + i, j*n + n + (i + 1)%n, j*n + (i + 1)%n]], [for (i = [0 : n - 1]) [m*n + 1, (m - 1)*n + (i + 1)%n, (m - 1)*n + i]])); }
piece("skirt", "cotton", "#d1495b") difference() { cone(0); cone(-cloth); }
piece("waistband", "cotton", "#8f2d3d") translate([0, 0, length - band]) scale([1.12, 0.88, 1]) difference() { cylinder(r = r + 2, h = band); translate([0, 0, -1]) cylinder(r = r - cloth, h = band + 2); }
piece("button", "bought", "#f2e9d8") translate([-1.12*(r + 2), 0, length - band/2]) rotate([0, -90, 0]) cylinder(d = 22, h = 4);
