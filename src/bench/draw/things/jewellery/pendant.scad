// Pendant
// also: pendant necklace, stone necklace, locket, amulet, charm necklace
// A smooth stone held in a metal rim, on a leather cord that ties behind the neck.
place("body");
stone = 38;       // how high the stone is
narrow = 0.76;    // how wide the stone is beside its height
thick = 8;        // how thick the stone is
rim = 3;          // how wide the metal rim is
cord = 2.4;       // how thick the cord is
loop = 150;       // how high the cord loop is
h = stone/2; w = h*narrow; top = 2*h + 2*rim; m = 40; hole = 3.4;
module oval(o) scale([(w + o)/(h + o), 1]) circle(r = h + o);
translate([0, 0, h + rim]) rotate([90, 0, 0]) {
  piece("back plate", "bought", "#c9a227") translate([0, 0, -1.5]) linear_extrude(1.5) oval(rim);
  piece("rim", "bought", "#c9a227") linear_extrude(4) difference() { oval(rim); oval(0); }
  piece("stone", "stone", "#1f8a8c") intersection() { linear_extrude(thick*2) oval(0); scale([w/h, 1, thick/h]) sphere(r = h*1.04); }
  for (i = [0 : 15]) piece("bead", "bought", "#e8cc62") translate([(w + rim/2)*cos(i*22.5), (h + rim/2)*sin(i*22.5), 4 + rim*0.42]) sphere(d = rim*0.95);
}
piece("bail", "bought", "#c9a227") translate([0, 0, top + hole + 1]) rotate([0, 90, 0]) linear_extrude(7, center = true, scale = 0.75) difference() { circle(r = hole + 2); circle(r = hole); }
/* The cord comes up out of the bail on both sides and meets behind the neck. */
z0 = top + hole + 1 + hole - cord/2; path = [for (i = [0 : m - 1]) let(a = i*360/m) [loop*0.36*sin(a)*(1 + 0.42*cos(a - 180)), loop/2*(1 - cos(a))]];
out = [for (i = [0 : m - 1]) let(d = path[(i + 1)%m] - path[(i + m - 1)%m]) [d[1], -d[0]]/norm(d)*cord/2];
piece("cord", "leather", "#5a3a22") translate([0, 0, z0]) rotate([90, 0, 0]) polyhedron([for (j = [0 : 7], i = [0 : m - 1]) [path[i][0] + out[i][0]*cos(j*45), path[i][1] + out[i][1]*cos(j*45), cord/2*sin(j*45)]], [for (j = [0 : 7], i = [0 : m - 1]) let(p = j*m, s = ((j + 1)%8)*m, b = (i + 1)%m) [p + i, s + i, s + b, p + b]]);
for (s = [-1, 1]) piece("sliding knot", "leather", "#5a3a22") translate([s*11, 0, z0 + loop - 0.6]) rotate([0, 90 + s*8, 0]) difference() { union() { cylinder(d = cord*2.6, h = 9, center = true); for (k = [-1 : 1]) translate([0, 0, k*3]) rotate_extrude() translate([cord*1.3, 0]) circle(d = 2.2); } cylinder(d = cord, h = 20, center = true); }
