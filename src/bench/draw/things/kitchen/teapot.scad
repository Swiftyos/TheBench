// Teapot
// also: tea pot, ceramic teapot, china teapot, brewing pot
// A round clay pot with a lid, a spout and a handle. The spout starts behind a few small holes that hold back the leaves.
place("desk");
across = 165;     // how wide the pot is
height = 125;     // how high the pot is without its lid
opening = 74;     // how wide the opening is
wall = 5;         // how thick the clay is
handle = 15;      // how thick the handle is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = across/2; q = opening/2; H = height;
line = curve([[R*0.56, 0], [R*0.62, 5], [R*0.93, H*0.27], [R, H*0.48], [R*0.88, H*0.74], [R*0.6, H*0.92], [q + wall, H*0.965], [q + wall, H]]);   // the outside from the foot up
module side(up) polygon(concat([[-40, 0]], line, [[q + wall, H + up], [-40, H + up]]));
spout = curve([[-R*0.8, 0, H*0.34, 40], [-R*1.12, 0, H*0.42, 32], [-R*1.38, 0, H*0.68, 21], [-R*1.58, 0, H*0.94, 17], [-R*1.68, 0, H*1.0, 16]], 4);   // its middle line, and how thick it is
ear = curve([[R*0.8, 0, H*0.82], [R*1.2, 0, H*0.92], [R*1.56, 0, H*0.72], [R*1.5, 0, H*0.4], [R*0.9, 0, H*0.2]], 5);
module at(p) translate([p[0], p[1], p[2]]) children();
piece("pot", "clay", "#d8663f") difference() { rotate_extrude() difference() { side(0); offset(-wall) side(wall + 1); } for (y = [-1 : 1], z = [-1 : 1]) translate([-R, y*8, H*0.38 + z*8]) rotate([0, 90, 0]) cylinder(d = 5, h = R*0.5); }
piece("spout", "clay", "#d8663f") difference() {
  for (i = [0 : len(spout) - 2]) hull() { at(spout[i]) sphere(d = spout[i][3]); at(spout[i + 1]) sphere(d = spout[i + 1][3]); }
  for (i = [0 : len(spout) - 2]) hull() { at(spout[i]) sphere(d = spout[i][3] - 7); at(spout[i + 1]) sphere(d = spout[i + 1][3] - 7); }
  rotate_extrude() side(0); at(spout[len(spout) - 1]) rotate([0, -35, 0]) translate([0, 0, 13]) cube([40, 40, 20], center = true);
}
piece("handle", "clay", "#d8663f") difference() { for (i = [0 : len(ear) - 2]) hull() { at(ear[i]) scale([1, 1.3, 1]) sphere(d = handle); at(ear[i + 1]) scale([1, 1.3, 1]) sphere(d = handle); } rotate_extrude() side(0); }
piece("lid", "clay", "#d8663f") translate([0, 0, H]) rotate_extrude() polygon(concat([[0, -10], [q - 5, -10], [q - 3, 0], [q + wall, 0]], curve([[q + wall + 1, 3], [q*0.7, 14], [q*0.3, 20], [6, 23], [6, 27], [12, 34], [10, 42], [0, 45]], 5)));
