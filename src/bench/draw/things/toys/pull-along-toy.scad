// Pull-along toy
// also: pull toy, pull-along dog, dog on wheels, toy dog on a string, wooden pull-along animal
// A long wooden sausage dog on wheels, with felt ears and a warm coat. It trots along behind a child who pulls the string.
place("floor");
long = 220;       // how long the dog's body is
thick = 44;       // how thick the wood is
wheel = 58;       // how big the wheels are
tyre = 14;        // how thick the wheels are
ear = 48;         // how long the ears are
string = 230;     // how long the string is
rounded = 7;      // how much the edges are rounded
a = long/2 - 34; za = wheel/2; h = za + 40; x1 = thick/2; brown = "#b0693a"; red = "#e23b3b"; dark = "#33261d"; yellow = "#ffcf3f";
module flat(w) rotate([90, 0, 90]) linear_extrude(w, center = true) children();
module blob(p, r, q, k) hull() { translate(p) circle(r = r); translate(q) circle(r = k); }
/* The dog from the side: body, two legs over the axles, neck, head and tail. */
module dog(o = 0) { blob([-a, h], 34 + o, [a, h], 31 + o); for (e = [-a, a]) blob([e, za], 15 + o, [e, h], 27 + o); blob([-a - 2, h + 6], 27 + o, [-a - 34, h + 58], 24 + o); blob([-a - 34, h + 60], 28 + o, [-a - 86, h + 47], 15 + o); blob([a + 20, h + 12], 9 + o, [a + 58, h + 58], 6 + o); }
piece("dog", "hardwood", brown) { flat(thick) dog(); fillet(rounded, "left outline, right outline"); hole(9, [[-a, za], [a, za]], from = "left"); }
piece("coat", "felt", red) difference() { intersection() { union() { flat(thick + 6) blob([-a, h], 37, [a, h], 34); fillet(rounded + 2, "left outline, right outline"); } translate([0, 8, h + 25]) cube([thick*2, long*0.42, 64], center = true); } union() { flat(thick) blob([-a, h], 34, [a, h], 31); fillet(rounded, "left outline, right outline"); } }
piece("collar", "leather", yellow) difference() { translate([0, -a - 17, h + 31]) rotate([31, 0, 0]) cube([thick + 6, 62, 12], center = true); flat(thick) dog(); }
for (s = [-1, 1]) {
  piece("ear", "felt", dark) translate([s*(x1 + 1.5), 0, 0]) flat(3) hull() { translate([-a - 28, h + 76]) circle(r = 7); translate([-a - 14, h + 80 - ear]) circle(r = 16); }
  piece("eye", "wood", "#17171a") translate([s*x1, -a - 52, h + 66]) rotate([0, s*90, 0]) cylinder(d = 10, h = 3);
}
piece("nose", "wood", "#17171a") difference() { translate([0, -a - 101, h + 53]) sphere(d = 19); flat(thick) dog(); }
for (y = [-a, a]) turns([0, y, za], [1, 0, 0]) translate([0, y, za]) rotate([0, 90, 0]) {
  piece("axle", "wood", "#d9b382") cylinder(d = 8, h = thick + 2 + 2*tyre, center = true);
  for (s = [-1, 1]) {
    piece("wheel", "hardwood", "#2f8f9d") translate([0, 0, s*(x1 + 1 + tyre/2)]) { cylinder(d = wheel, h = tyre, center = true); fillet(3, "outline"); hole(8); }
    piece("hub cap", "plywood", yellow) translate([0, 0, s*(x1 + 3 + tyre)]) cylinder(d = wheel*0.42, h = 4, center = true);
  }
}
y1 = -a - 34; piece("string", "rope", "#f5ead0") sweep([[0, y1, h - 2], [0, y1 - string*0.25, h*0.62], [0, y1 - string*0.6, 14], [0, y1 - string, 12]], d = 4, smooth = true);
piece("wooden bead", "wood", red) translate([0, y1 - string - 12, 13]) sphere(d = 26);
