// Hand saw
// also: saw, wood saw, panel saw, carpenter's saw, tenon saw
// A wide thin blade with teeth along one edge, for cutting boards. The wooden handle has a hole for your fingers.
place("hand");
length = 560;     // how long it is
heel = 120;       // how deep the blade is at the handle
toe = 50;         // how deep the blade is at the far end
teeth = 44;       // how many teeth there are
steel = 1;        // how thick the blade is
wood = 22;        // how thick the handle is
yt = -length/2; B = length - 90; yb = yt + B; pitch = B/teeth; e = length/2;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module pad(r, l) hull() for (p = l) translate(p) circle(r = r);
piece("blade", "steel", "#cfd5da") side(steel) polygon(concat([[yb + 24, heel*0.12], [yb + 6, heel], [yt + 14, toe], [yt, toe - 12]], [for (i = [0 : teeth - 1], j = [0, 1]) [yt + (i + j*0.75)*pitch, j == 0 ? 0 : -pitch*0.55], ], [[yb, 0]]));
piece("handle", "hardwood", "#b5713a") difference() {
  side(wood) { difference() { union() { pad(17, [[yb - 24, heel*0.32], [yb - 16, heel*0.76], [yb + 6, heel*0.88]]); pad(16, [[yb + 6, heel*0.88], [e - 22, heel*0.98]]); pad(16, [[e - 26, heel*0.92], [e - 20, heel*0.3]]); pad(15, [[e - 20, heel*0.3], [e - 6, heel*0.05]]); pad(15, [[yb - 20, heel*0.32], [e - 22, heel*0.16]]); pad(12, [[e - 24, heel*0.98], [e - 6, heel*1.06]]); }
    pad(13, [[yb + 24, heel*0.42], [yb + 20, heel*0.68], [yb + 34, heel*0.74], [e - 52, heel*0.4]]); } }
  translate([0, 0, 0]) side(steel + 0.1) polygon([[yb - 90, -5], [yb + 24, heel*0.12], [yb + 6, heel], [yb - 90, heel + 20]]);
}
for (p = [[-22, 0.36], [-14, 0.6], [2, 0.82]]) piece("brass nut", "brass", "#d9b34a") translate([0, yb + p[0], heel*p[1]]) rotate([0, 90, 0]) cylinder(d = 11, h = wood + 2, center = true);
