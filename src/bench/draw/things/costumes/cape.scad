// Cape
// also: superhero cape, hero cape, dress-up cape, vampire cape
// A wide cape that hangs from the shoulders in folds, with a star on the back. The neck closes with a tab that pulls open, so it can't choke anybody.
place("body");
length = 860;     // how long it is
shoulders = 400;  // how wide the shoulders are
hem_width = 760;  // how wide the bottom is
folds = 9;        // how many folds there are
band = 60;        // how wide the band along the bottom is
star = 210;       // how big the star is
cloth = 3;        // how thick the cloth is
s = shoulders/2; h = hem_width/2; n = 72;
/* Height, how far out at the side and behind, how deep the folds are, and how far it opens in front, degrees. */
rows = [[0, h, h*0.72, 0.1, 50], [band/length, h*0.98, h*0.7, 0.1, 49], [0.3, h*0.66 + s*0.32, h*0.47 + s*0.2, 0.09, 42], [0.6, h*0.3 + s*0.7, h*0.2 + s*0.42, 0.06, 34], [0.8, s*1.04, s*0.62, 0.03, 27], [0.89, s*0.95, s*0.54, 0.01, 22], [0.95, s*0.72, s*0.46, 0, 17], [1, 82, 76, 0, 12]];
function edge(q, o) = [for (i = [0 : n]) let(a = q[4] - 90 + i*(360 - 2*q[4])/n, k = 1 + q[3]*cos(i*360*folds/n)) [(q[1]*k + o)*cos(a), (q[2]*k + o)*sin(a), q[0]*length]];
function strip(q, a, b) = let(u = edge(q, b), v = edge(q, a)) concat(u, [for (i = [n : -1 : 0]) v[i]]);
module sheet(P) { m = len(P); k = len(P[0]); e = (m - 1)*k; polyhedron([for (r = P) each r], concat([for (i = [0 : n - 1]) [i, i + 1, k - 2 - i, k - 1 - i]], [for (j = [0 : m - 2], i = [0 : k - 1]) let(p = j*k, q = (i + 1)%k) [p + i, p + k + i, p + k + q, p + q]], [for (i = [0 : n - 1]) [e + k - 1 - i, e + k - 2 - i, e + i + 1, e + i]])); }
piece("cape", "cotton", "#d62839") sheet([for (i = [1 : 7]) strip(rows[i], -cloth, 0)]);
piece("hem band", "cotton", "#f6c445") sheet([strip(rows[0], -cloth, 0), strip(rows[1], -cloth, 0)]);
piece("star", "felt", "#f6c445") intersection() { sheet([for (i = [2 : 4]) strip(rows[i], 0, 3)]); translate([0, 0, length*0.56]) rotate([-90, 0, 0]) linear_extrude(h*3) polygon([for (k = [0 : 9]) (k%2 ? 0.42 : 1)*star/2*[sin(k*36), -cos(k*36)]]); }
piece("collar", "cotton", "#a81c2c") translate([0, 0, length]) linear_extrude(38) difference() { scale([1, 76/82]) circle(r = 82); scale([1, 73/79]) circle(r = 79); polygon([[0, 0], [-300*sin(12), -300], [300*sin(12), -300]]); }
piece("tab", "felt", "#f6c445") translate([0, 0, length + 6]) linear_extrude(26) intersection() { difference() { scale([1, 79/85]) circle(r = 85); scale([1, 76/82]) circle(r = 82); } polygon([[0, 0], [-300*sin(24), -300], [300*sin(24), -300]]); }
