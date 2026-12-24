// Baby bib
// also: bib, dribble bib, feeding bib, toddler bib
// A soft bib with a bound edge and a felt duck. The two ends do up behind the neck with a popper.
place("body");
wide = 210;       // how wide the bib is
long = 215;       // how long it hangs below the neck
neck = 104;       // how wide the neck hole is
edge = 9;         // how wide the bound edge is
duck = 92;        // how wide the duck is
cloth = 3;        // how thick the cloth is, both layers
R = wide*0.86; c = min(wide*0.3, long*0.3); k = duck/92; zn = long + neck*0.42;
module shape() difference() { union() { hull() for (s = [-1, 1]) { translate([s*(wide/2 - c), c]) circle(r = c); translate([s*(wide/2 - 26), long - 28]) circle(r = 26); } translate([0, zn]) circle(r = neck/2 + 30); } translate([0, zn]) circle(r = neck/2); translate([-5, zn]) rotate(-14) square([7, neck*2]); }
/* The flat shape is wrapped round the chest. */
module wrap(a, b) difference() { intersection() { translate([0, R, -20]) cylinder(r = R + b, h = zn + neck*2); rotate([90, 0, 0]) linear_extrude(R, center = true) children(); } translate([0, R, -30]) cylinder(r = R + a, h = zn + neck*3); }
piece("bib", "cotton", "#bfe3ef") wrap(-cloth, 0) offset(-edge) shape();
piece("bound edge", "cotton", "#f2994a") wrap(-cloth, 0) difference() { shape(); offset(-edge - 0.01) shape(); }
module body_() { scale([1, 0.72]) circle(r = 34*k); translate([24*k, 32*k]) circle(r = 18*k); polygon([[-30*k, 0], [-46*k, 24*k], [-14*k, 18*k]]); }
translate([0, 0, 0]) {
  piece("duck", "felt", "#ffd23f") wrap(0, 2) translate([-4*k, long*0.36]) body_();
  piece("beak", "felt", "#ee6c2d") wrap(0, 2) translate([-4*k, long*0.36]) difference() { polygon([[36*k, 38*k], [56*k, 31*k], [36*k, 25*k]]); body_(); }
  piece("wing", "felt", "#f7b01e") wrap(2, 4) translate([-12*k, long*0.36 + 2*k]) scale([1, 0.62]) circle(r = 16*k);
  piece("eye", "felt", "#2b2622") wrap(2, 3.5) translate([24*k, long*0.36 + 36*k]) circle(r = 3.6);
}
piece("popper", "bought", "#ffffff") wrap(0, 3) translate([neck*0.24, zn + neck/2 + 13]) circle(r = 6);
