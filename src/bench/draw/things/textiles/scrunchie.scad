// Scrunchie
// also: hair scrunchie, hair tie, hair band, elastic hair tie
// A tube of soft cloth gathered up on a ring of elastic, to hold a ponytail without pulling the hair.
place("hand");
across = 110;     // how wide it is
fat = 34;         // how fat the ring is
folds = 15;       // how many folds there are
deep = 5;         // how deep each fold is
bow = 40;         // how long the ears of the bow are
cloth = 2;        // how thick the cloth is
R = (across - fat)/2; n = folds*6; s = 10; f = fat/2; pink = "#d9527f";
/* A ring whose thickness goes in and out: that's the gathers. */
function skin(o) = [for (i = [0 : n - 1]) let(a = i*360/n, g = deep*sin(a*folds), t = 3*sin(a*folds*0.4 + 40)) for (k = [0 : s - 1]) let(b = k*360/s, w = f + o + g*(0.6 + 0.4*cos(b))) [(R + w*cos(b))*cos(a), (R + w*cos(b))*sin(a), f + deep + t*0.6 + w*0.86*sin(b)]];
faces = [for (i = [0 : n - 1], k = [0 : s - 1]) let(p = i*s, q = ((i + 1)%n)*s, b = (k + 1)%s) [p + k, p + b, q + b, q + k]];
out = skin(0); in = skin(-cloth); z = f + deep;
module ears() for (s = [-1, 1]) translate([0, -across/2 - 1, z]) rotate([0, 90 - s*62, 0]) hull() { translate([0, 0, 0]) sphere(d = 9); translate([bow*0.62, 0, 0]) scale([1.3, 0.42, 1]) sphere(d = 21); translate([bow, 0, 0]) sphere(d = 6); }
piece("cloth", "velvet", pink) difference() { polyhedron(out, faces); polyhedron(in, faces); translate([0, -across/2 - 1, z]) sphere(d = 16); }
piece("elastic", "rubber", "#f3efe6") translate([0, 0, z]) rotate_extrude() translate([R, 0]) circle(d = 8);
piece("knot", "velvet", "#b83a66") translate([0, -across/2 - 1, z]) sphere(d = 16);
piece("bow ear", "velvet", "#f08bb0") difference() { ears(); translate([0, -across/2 - 1, z]) sphere(d = 16); polyhedron(out, faces); }
