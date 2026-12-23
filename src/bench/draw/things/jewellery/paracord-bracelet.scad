// Paracord bracelet
// also: survival bracelet, rope bracelet, cord bracelet, knotted bracelet
// One long cord knotted in two colours round a core, with a clip buckle. Undone, it gives you a few metres of strong cord.
place("body");
wrist = 190;      // how far it is round the inside
wide = 24;        // how wide it is
thick = 10;       // how thick it is
knots = 22;       // how many knots there are
buckle = 32;      // how long the buckle is
r = wrist/2/PI + thick/2; gap = 2*asin(buckle/2/r); w = (360 - gap)/knots;
module core(o) rotate_extrude() translate([r, 0]) square([thick*0.34 + o, wide*0.4 + o], center = true);
translate([0, 0, wide/2 + 1]) {
  piece("core cord", "rope", "#23282d") core(0);
  for (i = [0 : knots - 1]) rotate(gap/2 - 90 + (i + 0.5)*w) piece("knot", "rope", i%2 ? "#f26419" : "#33658a") difference() {
    intersection() { hull() for (s = [-1, 1]) translate([r, 0, s*(wide/2 - thick*0.6)]) sphere(d = thick*1.2);
      linear_extrude(2*wide, center = true) polygon([[0, 0], [2*r*cos(w/2), -2*r*sin(w/2)], [2*r*cos(w/2), 2*r*sin(w/2)]]); }
    core(0); }
  piece("buckle", "bought", "#23282d") translate([0, -r - thick*0.3, 0]) rotate([90, 0, 0]) linear_extrude(thick*0.9, center = true) difference() {
    offset(3) square([buckle*0.96 - 6, wide - 4], center = true);
    for (s = [-1, 1]) translate([buckle*0.12, s*(wide/2 - 1)]) circle(d = wide*0.3); }
  piece("buckle", "bought", "#3c4248") translate([buckle*0.12, -r - thick*0.75 - 0.6, 0]) cube([buckle*0.3, 1.2, wide*0.42], center = true);
}
