// Ring
// also: finger ring, gemstone ring, engagement ring, silver ring, wedding ring
// A metal band with a cut stone on top, held by small claws, and a tiny stone at each side.
place("body");
finger = 17.5;    // how wide the finger hole is
wide = 4;         // how wide the band is
thick = 1.8;      // how thick the band is
stone = 9;        // how big the stone is
claws = 6;        // how many claws there are
r = finger/2; z = 2*r + 2*thick; g = stone/2; seat = 4.2;
translate([0, 0, r + thick]) rotate([90, 0, 0]) piece("band", "brass", "#d9b13b") rotate_extrude() translate([r, 0]) hull() { translate([0, -wide*0.4]) square([0.4, wide*0.8]); translate([thick*0.55, 0]) scale([thick*0.45/(wide/2), 1]) circle(r = wide/2); }
module claw(i) rotate(i*360/claws + 30) hull() { translate([g*0.42, 0, 0.3]) sphere(d = 1.3); translate([g*1.02, 0, seat]) sphere(d = 1.3); }
translate([0, 0, z - 0.5]) {
  piece("setting", "bought", "#d9b13b") { cylinder(d1 = stone*0.5, d2 = stone*0.56, h = 1); for (i = [0 : claws - 1]) { claw(i); rotate(i*360/claws + 30) hull() { translate([g*1.02, 0, seat]) sphere(d = 1.3); translate([g*0.9, 0, seat + 1.7]) sphere(d = 1.3); } } translate([0, 0, 1.9]) rotate_extrude() translate([g*0.66, 0]) circle(d = 0.9); }
  piece("stone", "bought", "#3f8efc") difference() { translate([0, 0, seat]) { translate([0, 0, -g*0.86]) cylinder(r1 = 0.4, r2 = g, h = g*0.86, $fn = 16); cylinder(r = g, h = 0.5, $fn = 16); translate([0, 0, 0.5]) cylinder(r1 = g, r2 = g*0.6, h = g*0.3, $fn = 16); } }
}
for (s = [-1, 1]) translate([0, 0, r + thick]) rotate([0, s*32, 0]) translate([0, 0, r + thick - 0.3]) { piece("side setting", "bought", "#d9b13b") cylinder(d1 = 3, d2 = 3.6, h = 1.1); piece("side stone", "bought", "#f2f7ff") translate([0, 0, 1.1]) { cylinder(d = 3, h = 0.3, $fn = 8); translate([0, 0, 0.3]) cylinder(d1 = 3, d2 = 1.6, h = 0.7, $fn = 8); } }
