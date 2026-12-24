// Bow tie
// also: bowtie, dickie bow, dicky bow, spotted bow tie
// A soft bow with spots, held in the middle by a small band, on a neck strap that does up with a clip at the back.
place("body");
wide = 125;       // how wide the bow is
high = 62;        // how high the ends of the bow are
puff = 26;        // how puffed out the bow is
neck = 390;       // how far it is round the neck
spots = 5;        // how many spots there are on each side
strap = 18;       // how wide the neck strap is
cloth = 3;        // how thick the cloth is
a = wide/2; r = neck/6.283; mid = high*0.2; blue = "#2a4d9b"; z0 = high/2;
/* One side of the bow is a loop of cloth, narrow at the middle and wide at the end. */
module wing(s, o) hull() { translate([s*(mid*0.4), 0, z0]) cube([1, 9 + 2*o, high*0.5 + (o < 0 ? 40 : 0)], center = true); translate([s*(a*0.6), 0, z0]) scale([1, 1, 1]) cube([1, puff + 2*o, high*0.88 + (o < 0 ? 40 : 0)], center = true); translate([s*(a - 6), 0, z0]) scale([0.4, 1, 1]) cylinder(d = puff*0.74 + 2*o, h = high + (o < 0 ? 40 : 0), center = true); }
for (s = [-1, 1]) {
  piece("bow", "silk", blue) difference() { wing(s, 0); wing(s, -cloth); translate([0, 0, z0]) cube([mid, 99, 99], center = true); hull() { translate([s*mid*0.5, -8, z0]) sphere(d = 5); translate([s*a*0.5, -puff*0.56, z0]) sphere(d = 4); } }
  for (i = [0 : spots - 1]) let(t = i/max(1, spots - 1), x = a*(0.34 + 0.5*(i%2 ? 1 : 0.5) + (i == spots - 1 ? 0.16 : 0)), z = (t - 0.5)*high*0.66) piece("spot", "silk", "#fbf4ea") difference() { intersection() { wing(s, 1.4); translate([s*min(x, a*0.9), 0, z0 + z]) rotate([90, 0, 0]) cylinder(d = 11, h = 60); } wing(s, 0); }
}
piece("middle band", "silk", "#d1344b") difference() { translate([0, 0, z0]) hull() { cube([mid, 15, high*0.56], center = true); translate([0, 0, 0]) cube([mid, 22, high*0.36], center = true); } translate([0, 0, z0]) cube([mid*0.8, 8, high*0.4], center = true); }
piece("neck strap", "silk", blue) translate([0, r + 9.5, z0 - strap/2]) linear_extrude(strap) difference() { scale([1, 0.97]) circle(r = r); scale([1, 0.97]) circle(r = r - cloth); }
piece("clip", "bought", "#c9ced4") translate([0, 2*r + 9.5 - r*0.03, z0]) rotate([-90, 0, 0]) translate([0, 0, 0]) linear_extrude(4) difference() { square([30, strap + 8], center = true); translate([6, 0]) square([5, strap], center = true); translate([-6, 0]) square([5, strap], center = true); }
