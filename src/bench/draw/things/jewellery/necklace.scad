// Necklace
// also: bead necklace, beaded necklace, string of beads, pearl necklace
// Beads on a strong thread, the biggest at the front, with a drop in the middle and a small clasp behind the neck.
place("body");
long = 480;       // how long it is all the way round
bead = 15;        // how big the biggest bead is
small = 7;        // how big the smallest bead is
drop = 34;        // how long the drop in the middle is
thread = 1.4;     // how thick the thread is
slope = 40;       // how steeply it hangs, degrees
r = long/6.36; m = 40;
/* The loop it hangs in, narrower in front, and how far along it each point is. */
half = [for (i = [0 : m]) let(a = i*180/m) [r*(0.98 - 0.2*cos(a))*sin(a), -r*1.05*cos(a)]];
function run(i) = i == 0 ? 0 : run(i - 1) + norm(half[i] - half[i - 1]);
far = [for (i = [0 : m]) run(i)]; tx = [for (i = [0 : m]) [far[i], half[i][0]]]; ty = [for (i = [0 : m]) [far[i], half[i][1]]];
function size(k) = max(small, bead*(1 - 0.045*k));
function pos(k) = k == 0 ? 0 : pos(k - 1) + (size(k - 1) + size(k))*0.51;
spot = [for (k = [0 : 45]) pos(k)]; last = max([for (k = [0 : 45]) if (spot[k] < far[m] - 14) k]);
path = concat(half, [for (i = [m - 1 : -1 : 1]) [-half[i][0], half[i][1]]]); n = len(path);
out = [for (i = [0 : n - 1]) let(d = path[(i + 1)%n] - path[(i + n - 1)%n]) [d[1], -d[0]]/norm(d)*thread/2];
translate([0, 0, (r*1.05 + bead/2 + drop)*sin(slope) + bead/2]) rotate([slope, 0, 0]) {
  points = [for (j = [0 : 5], i = [0 : n - 1]) [path[i][0] + out[i][0]*cos(j*60), path[i][1] + out[i][1]*cos(j*60), thread/2*sin(j*60)]];
  faces = [for (j = [0 : 5], i = [0 : n - 1]) let(p = j*n, s = ((j + 1)%6)*n, b = (i + 1)%n) [p + i, s + i, s + b, p + b]];
  module threaded(s, k) difference() { children(); translate([-s*lookup(spot[k], tx), -lookup(spot[k], ty), 0]) polyhedron(points, faces); }
  piece("thread", "rope", "#f4f1e8") polyhedron(points, faces);
  for (k = [0 : last], s = k == 0 ? [1] : [-1, 1]) translate([s*lookup(spot[k], tx), lookup(spot[k], ty), 0]) if (k%3 == 0) piece("bright bead", "bought", "#e4572e") threaded(s, k) sphere(d = size(k)); else piece("bead", "bought", k%3 == 1 ? "#1b998b" : "#f5e9cf") threaded(s, k) sphere(d = size(k));
  piece("drop", "bought", "#1b998b") translate([0, -r*0.82*1.28 - bead/2, 0]) rotate([90, 0, 0]) { hull() { cylinder(d = 3, h = 1); translate([0, 0, drop - 8]) sphere(d = 15); } }
  piece("clasp", "bought", "#d9b13b") translate([0, r*1.05, 0]) { rotate([0, 90, 0]) cylinder(d = 5, h = 12, center = true); translate([0, 5.4, 0]) rotate_extrude() translate([3.6, 0]) circle(d = 1.6); }
}
