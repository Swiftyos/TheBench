// Pom-pom garland
// also: pom pom bunting, pompom string, yarn ball garland, party garland
// Fluffy balls of yarn threaded on a string, to hang across a window, a shelf or a bed.
place("wall");
length = 900;     // how wide it hangs
sag = 170;        // how far it hangs down in the middle
balls = 11;       // how many pom-poms there are
ball = 66;        // how big the pom-poms are
string = 4;       // how thick the string is
loop = 34;        // how big the loops at the ends are
w = length/2; m = 30; colours = ["#ef476f", "#ffd166", "#06b49a", "#fbf4ea", "#f78c4b", "#4d8fd1"]; r = ball/2;
function hang(x) = sag*x*x/w/w;
z0 = r + 4;
/* The line the string follows, and how far along it each point is. */
path = [for (i = [0 : m]) let(x = -w + i*2*w/m) [x, 0, z0 + hang(x)]];
function far(i) = i == 0 ? 0 : far(i - 1) + norm(path[i] - path[i - 1]);
way = [for (i = [0 : m]) far(i)]; xs = [for (i = [0 : m]) [way[i], path[i][0]]]; gap = way[m]/balls;
module cord() for (i = [0 : m - 1]) hull() { translate(path[i]) sphere(d = string); translate(path[i + 1]) sphere(d = string); }
translate([0, -r - 2, 0]) {
  piece("string", "rope", "#8a6b4a") { cord(); for (s = [-1, 1]) translate([s*(w + loop/2), 0, z0 + sag + loop*0.12]) rotate([90, 0, 0]) rotate_extrude() translate([loop/2, 0]) circle(d = string); }
  for (i = [0 : balls - 1]) let(x = lookup((i + 0.5)*gap, xs)) piece("pom-pom", "yarn", colours[i%6]) difference() { translate([x, 0, z0 + hang(x)]) sphere(d = ball*(i%2 ? 0.8 : 1)); cord(); }
}
