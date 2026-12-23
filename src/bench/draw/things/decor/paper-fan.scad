// Paper fan
// also: folding fan, hand fan, pleated fan, japanese fan
// Thin bamboo sticks turn on one pin, with a strip of folded paper glued across them. Shut it like a book and it fits in a pocket.
place("hand");
long = 230;       // how long the sticks are
sticks = 13;      // how many sticks there are
spread = 150;     // how far the fan opens, degrees
paper = 130;      // how wide the paper is
pleat = 5;        // how steep the folds are, degrees
stick = 9;        // how wide the sticks are
n = sticks; step = 1.6; L = long; r1 = L - paper; a0 = 90 - spread/2; da = spread/(n - 1);
function at(k, r) = let (a = a0 + k*da/2) [r*cos(a), step*(k/2 - (n - 1)/2) - step/2 - (k % 2 == 0 ? 0 : 2*r*sin(pleat)*0.5), r*sin(a)];
module leaf(p, q, c) { N = 2*n - 1; piece("paper", "paper", c) polyhedron(concat([for (y = [-1, 0], r = [p, q], k = [0 : N - 1]) at(k, r) + [0, y, 0]]),
  concat([for (k = [0 : N - 2]) each [[k, k + N, k + N + 1], [k, k + N + 1, k + 1], [2*N + k, 3*N + k + 1, 3*N + k], [2*N + k, 2*N + k + 1, 3*N + k + 1], [k, k + 1, 2*N + k + 1], [k, 2*N + k + 1, 2*N + k], [N + k, 3*N + k, 3*N + k + 1], [N + k, 3*N + k + 1, N + k + 1]]], [[0, 2*N, 3*N, N], [N - 1, 2*N - 1, 4*N - 1, 3*N - 1]])); }
leaf(r1, L - 26, "#d8262c"); leaf(L - 26, L - 4, "#f6c945");
for (i = [0 : n - 1]) { end = i == 0 || i == n - 1; translate([0, step*(i - (n - 1)/2), 0]) rotate([0, -(a0 + i*da), 0]) rotate([90, 0, 0]) piece(end ? "outer stick" : "stick", "bought", end ? "#5b2c14" : "#e3c078") linear_extrude(step - 0.1, center = true) difference() { hull() { translate([-8, 0]) circle(d = stick + 3); translate([L, 0]) circle(d = stick*(end ? 1.2 : 0.7)); } } }
piece("pin", "bought", "#c9a13b") rotate([90, 0, 0]) { translate([0, 0, -n*step/2 - 1]) cylinder(d = 5, h = n*step + 5.6); translate([0, 0, -n*step/2 - 1.2]) cylinder(d = 11, h = 2.4, center = true); translate([0, 0, n*step/2 + 4.4]) cylinder(d = 11, h = 2.4, center = true); }
piece("tassel", "rope", "#d8262c") translate([0, -n*step/2 - 1.6, 0]) { rotate([90, 0, 0]) rotate_extrude() translate([4.2, 0]) circle(d = 3); translate([0, 0, -38]) cylinder(d = 3, h = 34); translate([0, 0, -42]) sphere(d = 13); translate([0, 0, -94]) cylinder(d1 = 17, d2 = 10, h = 50, $fn = 14); }
