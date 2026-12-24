// Ladder toss
// also: ladder golf, ladder ball, bola toss, ladder ball toss
// Three bars of pipe on a stand. You throw two balls on a cord so that they wrap round a bar. The top bar scores most.
place("outside");
width = 620;      // how wide it is
height = 1000;    // how high the top bar is
bars = 3;         // how many bars there are
foot = 600;       // how long the feet are
pipe = 32;        // how thick the pipe is
cord = 330;       // how long the cords are
ball = 42;        // how big the balls are
step = (height - 60)/bars; X = width/2; z0 = pipe/2 + 5; w = "#f4f4ef"; join = "#3a3d40"; sets = [[0, -0.22, 0.3], [0, 0.25, 0.45], [1, -0.1, 0.4], [1, 0.3, 0.62], [2, -0.28, 0.5], [2, 0.12, 0.35]];
module tube(p, turn, l) piece("pipe", "PVC pipe", w) translate(p) rotate(turn) difference() { cylinder(d = pipe, h = l); translate([0, 0, -1]) cylinder(d = pipe - 4, h = l + 2); }
module sleeve(d) { cylinder(d = pipe + 9, h = d, center = true); }
module fit(n, p, arms) piece(n, "bought", join) translate(p) difference() { union() for (t = arms) rotate(t) translate([0, 0, 17]) cylinder(d = pipe + 9, h = 48, center = true); for (t = arms) rotate(t) translate([0, 0, 5]) cylinder(d = pipe, h = 60); }
for (s = [-1, 1]) {
  fit("pipe tee", [s*X, 0, z0], [[0, 0, 0], [90, 0, 0], [-90, 0, 0]]);
  for (y = [-1, 1]) { tube([s*X, y*5, z0], [-y*90, 0, 0], foot/2 - 5); piece("end cap", "bought", join) translate([s*X, y*(foot/2 + 4), z0]) rotate([y*90, 0, 0]) difference() { cylinder(d = pipe + 9, h = 34); translate([0, 0, 4]) cylinder(d = pipe, h = 34); } }
  for (i = [0 : bars - 1]) { z = z0 + 5 + i*step; tube([s*X, 0, z], [0, 0, 0], step - 10); fit(i < bars - 1 ? "pipe tee" : "pipe elbow", [s*X, 0, z0 + (i + 1)*step], concat([[180, 0, 0], [0, -s*90, 0]], i < bars - 1 ? [[0, 0, 0]] : [])); }
}
for (i = [1 : bars]) piece("bar", "PVC pipe", ["#d9412f", "#f2c230", "#2f8fb5"][i % 3]) translate([5 - X, 0, z0 + i*step]) rotate([0, 90, 0]) difference() { cylinder(d = pipe, h = 2*X - 10); translate([0, 0, -1]) cylinder(d = pipe - 4, h = width); }
for (k = [0 : len(sets) - 1]) { q = sets[k]; if (q[0] < bars) translate([q[1]*width, 0, z0 + (q[0] + 1)*step]) { c = k % 2 == 0 ? "#e4572e" : "#2f6fb5"; r = pipe/2 + 4; a = cord*q[2]; b = cord*(1 - q[2]);
  piece("cord", "rope", "#e9dcc0") { rotate([90, 0, 90]) rotate_extrude(angle = 180) translate([r, 0]) circle(d = 6); for (e = [[-r, a], [r, b]]) translate([0, e[0], -e[1] - ball - 6]) { cylinder(d = 6, h = e[1] + ball + 6); sphere(d = 14, $fn = 8); } }
  piece("ball", "bought", c) translate([0, -r, -a - ball/2]) sphere(d = ball, $fn = 20); piece("ball", "bought", c) translate([0, r, -b - ball/2]) sphere(d = ball, $fn = 20); } }
