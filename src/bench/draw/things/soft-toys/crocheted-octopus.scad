// Crocheted octopus
// also: crochet octopus, amigurumi octopus, baby octopus toy, knitted octopus, yarn octopus
// A round crocheted octopus with eight curly legs, made in the round from thick cotton yarn and stuffed.
place("floor");
head = 110;       // how wide the head is
high = 112;       // how high the head is
legs = 8;         // how many legs there are
leg = 125;        // how long the legs reach
curls = 3;        // how many curls there are in each leg
yarn = 17;        // how thick the legs are
rows = 13;        // how many rows of stitches there are up the head
r = head/2; h = high/2; n = curls*9; z0 = 20;
/* The head, with a ridge for every row. */
module knit(o) rotate_extrude() polygon(concat([[0, z0 + o]], [for (j = [0 : 2*rows]) let(t = -78 + 168*j/2/rows) [max(0, (r - o)*cos(t) - (o ? 0 : j%2 ? 0 : 1.8)), z0 + h + (h - o)*sin(t)]]));
piece("stuffing", "foam", "#fdfbf6") knit(5);
piece("head", "yarn", "#ff8a5c") difference() { knit(0); knit(5); }
/* One curly leg: a spring that gets thinner, lying on the ground. */
function coil(i) = let(u = i/n, f = u*curls*360 + 90, c = 11*(1 - 0.35*u), t = yarn/2*(1 - 0.45*u)) [[r*0.5 + (leg - r*0.5 + 10)*u, c*cos(f), t + c + c*sin(f)], [0, cos(f), sin(f)], [(leg - r*0.5)/(curls*6.283)/c, -sin(f), cos(f)], t];
rings = [for (i = [0 : n]) let(q = coil(i), e = q[1], d = q[2]/norm(q[2]), s = cross(d, e)) [for (k = [0 : 6]) let(a = k*360/7) q[0] + q[3]*(cos(a)*e + sin(a)*s)]];
sides = concat([[for (i = [0 : 6]) i]], [for (j = [0 : n - 1], i = [0 : 6]) let(p = j*7, q = (i + 1)%7) [p + i, p + 7 + i, p + 7 + q, p + q]], [[for (i = [6 : -1 : 0]) n*7 + i]]);
for (k = [0 : legs - 1]) piece("curly leg", "yarn", k%2 ? "#ff8a5c" : "#ffd166") difference() { rotate((k + 0.5)*360/legs - 90) polyhedron([for (q = rings) each q], sides); knit(0); }
for (s = [-1, 1]) { piece("eye", "bought", "#1c1d1f") translate([s*r*0.36, -r*0.9, z0 + h*0.98]) sphere(d = head*0.13); piece("cheek", "felt", "#f2607d") translate([s*r*0.6, -r*0.78, z0 + h*0.72]) scale([1, 0.5, 0.8]) sphere(d = head*0.13); }
piece("smile", "yarn", "#3a2430") translate([0, -r*0.95, z0 + h*0.84]) rotate([84, 0, 0]) rotate(210) rotate_extrude(angle = 120) translate([r*0.17, 0]) circle(d = 4);
