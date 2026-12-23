// Cowboy hat
// also: western hat, cowgirl hat, stetson style hat, rancher hat
// A stiff felt hat with a creased crown and a wide brim that curls up at the sides, with a leather band.
place("body");
round = 580;      // how far it is round the head
crown = 125;      // how high the crown is
brim = 95;        // how wide the brim is
curl = 62;        // how far the sides of the brim curl up
band = 24;        // how wide the band is
felt = 4;         // how thick the felt is
r = round/2/PI; n = 72;
module dome(o) difference() {
  union() { scale([0.9, 1.1, 1]) translate([0, 0, o < 0 ? -2 : 0]) cylinder(r1 = r + o, r2 = r*0.88 + o, h = crown*0.72 + (o < 0 ? 2 : 0)); hull() { translate([0, 0, crown*0.72]) scale([0.9, 1.1, 1]) cylinder(r = r*0.88 + o, h = 1); for (y = [-1, 1]) translate([0, y*r*0.42, crown - 22]) scale([1.45, 1.1, 1]) sphere(r = 22 + o + (y > 0 ? 4 : 0)); } }
  hull() for (y = [-1, 1]) translate([0, y*r*0.55, crown + 26 + y*4]) sphere(r = 27 - o);
  for (s = [-1, 1]) hull() { translate([s*(r*0.78 + 9), -r*0.75, crown*0.92]) sphere(r = 24 - o); translate([s*(r*0.95 + 14), -r*0.15, crown*0.86]) sphere(r = 14 - o); }
}
function up(q, a) = curl*pow(q, 1.7)*pow(abs(cos(a)), 2.4) - 16*q*pow(sin(a), 2);
function out(q, a) = 1 - 0.13*pow(q, 3)*pow(cos(a), 2);
piece("brim", "felt", "#b9824f") polyhedron([for (j = [0 : 13], i = [0 : n - 1]) let(a = i*360/n, q = (j < 7 ? j : 13 - j)/6, k = (r + brim*q)*out(q, a)) [0.9*k*cos(a), 1.1*k*sin(a), up(q, a) + (j < 7 ? 0 : felt)]],
  [for (j = [0 : 13], i = [0 : n - 1]) let(p = j*n, s = ((j + 1)%14)*n, b = (i + 1)%n) [p + i, s + i, s + b, p + b]]);
piece("crown", "felt", "#c99260") difference() { dome(0); dome(-felt); }
module ring(o, z0, h) translate([0, 0, z0]) scale([0.9, 1.1, 1]) cylinder(r1 = r*(1 - 0.12*z0/(crown*0.72)) + o, r2 = r*(1 - 0.12*(z0 + h)/(crown*0.72)) + o, h = h);
piece("band", "leather", "#5b3a21") difference() { ring(3, felt, band); ring(0, felt - 1, band + 2); }
piece("buckle", "bought", "#d9dde2") translate([-r*0.9 - 2, 0, felt + band/2]) rotate([90, 0, -90]) linear_extrude(4) difference() { scale([1, 0.8]) circle(r = band*0.62); scale([1, 0.74]) circle(r = band*0.36); }
