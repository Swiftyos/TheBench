// Amigurumi elephant
// also: amigurumi animal, crocheted animal, crochet elephant, crochet toy, knitted animal
// A little crocheted elephant. Each part is worked round and round in rows, stuffed, and sewn on.
place("floor");
body = 105;       // how wide the body is
head = 96;        // how wide the head is
ear = 74;         // how big the ears are
trunk = 24;       // how thick the trunk is
leg = 40;         // how thick the legs are
row = 7;          // how high each row of stitches is
grey = "#7fa3c7"; pink = "#f5a9b8"; pale = "#fff6e9"; r = head/2; bz = body*0.48 - 4; hz = bz + body*0.42 + r*0.62;
/* A ball worked in rows: each row is a small ridge. */
module knit(d, tall = 1, o = 0) { n = max(5, round(d*tall/row)); scale([1, 1, tall]) rotate_extrude() polygon(concat([[0, -d/2 + o]], [for (j = [1 : 2*n - 1]) let(t = -90 + 90*j/n) [(d/2 - o)*cos(t) - (o ? 0 : j%2 ? 0 : 1.6), (d/2 - o)*sin(t)]], [[0, d/2 - o]])); }
module tummy(o) translate([0, 6, bz]) knit(body, 0.96, o);
module skull(o) translate([0, -8, hz]) knit(head, 0.92, o);
module core() { translate([0, 6, bz]) scale([1, 1, 0.96]) sphere(d = body - 12); translate([0, -8, hz]) scale([1, 1, 0.92]) sphere(d = head - 12); hull() { translate([0, 0, bz]) sphere(d = body*0.4); translate([0, 0, hz]) sphere(d = body*0.4); } for (s = [-1, 1]) leg_(s, 4); }
module leg_(s, o) hull() { translate([s*body*0.26, -body*0.16, bz*0.62]) sphere(d = leg - 2*o); translate([s*body*0.34, -body*0.62, leg*0.5 - 2]) sphere(d = leg - 2*o); }
module floor_() translate([-300, -300, -99]) cube([600, 600, 99]);
piece("stuffing", "foam", "#fdfbf6") core();
piece("body", "yarn", grey) difference() { tummy(0); core(); skull(0); floor_(); }
piece("head", "yarn", grey) difference() { skull(0); core(); }
m = 9; function at(t) = [0, -8 - r*0.86 - 40*sin(t*100), hz - r*0.16 - 34*t + 34*t*t*t];
piece("trunk", "yarn", grey) difference() { for (i = [0 : m]) translate(at(i/m)) scale([1, 1, 0.92]) sphere(d = trunk*(1 - 0.32*i/m)); skull(0); }
for (s = [-1, 1]) {
  piece("ear", "yarn", grey) difference() { translate([s*(r + ear*0.3), -4, hz + r*0.12]) rotate([90, 0, s*16]) linear_extrude(9, center = true) scale([0.86, 1]) circle(d = ear); skull(0); }
  piece("inner ear", "felt", pink) difference() { translate([s*(r + ear*0.3), -4, hz + r*0.12]) rotate([90, 0, s*16]) translate([0, 0, 4.5]) linear_extrude(2) scale([0.86, 1]) circle(d = ear*0.68); skull(0); }
  piece("eye", "bought", "#1c1d1f") translate([s*r*0.44, -8 - r*0.86, hz + r*0.14]) sphere(d = head*0.11);
  piece("leg", "yarn", grey) difference() { leg_(s, 0); core(); tummy(0); floor_(); }
  piece("sole", "felt", pale) translate([s*body*0.34, -body*0.62, leg*0.5]) rotate([90, 0, s*10]) translate([0, 0, leg*0.45]) cylinder(d1 = leg*0.66, d2 = leg*0.5, h = 4);
  piece("arm", "yarn", grey) difference() { hull() { translate([s*body*0.36, -4, bz + body*0.24]) sphere(d = leg*0.66); translate([s*body*0.62, -body*0.24, bz - body*0.1]) sphere(d = leg*0.74); } tummy(0); }
}
piece("tail", "rope", "#4f6f8f") hull() { translate([0, body*0.5, bz - body*0.06]) sphere(d = 6); translate([0, body*0.72, bz - body*0.2]) sphere(d = 6); }
