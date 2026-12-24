// Horned helmet
// also: viking helmet, viking costume, barbarian helmet, helmet with horns
// A round helmet for dressing up, in stiffened paper painted like iron, with gold bands, wooden studs and two big horns.
place("body");
round = 590;      // how far it is round the head
high = 150;       // how high the round top is
band = 40;        // how wide the gold bands are
horn = 215;       // how long the horns are
horn_width = 58;  // how thick the horns are at the bottom
studs = 14;       // how many studs there are round the edge
paper = 3;        // how thick the shell is
r = round/6.283 + paper; ry = r*1.12; k = horn/215; gold = "#d9a92e"; iron = "#8f9aa6"; n = 9;
module dome(o) translate([0, 0, band*0.7]) { scale([1, (ry + o)/(r + o), (high - band*0.7 + o)/(r + o)]) sphere(r = r + o); translate([0, 0, -band*0.7 - (o < 0 ? 1 : 0)]) scale([1, (ry + o)/(r + o), 1]) cylinder(r = r + o, h = band*0.7 + (o < 0 ? 1.1 : 0.1)); }
module upper() translate([-300, -300, 0]) cube([600, 600, 500]);
module shell(p, q) difference() { intersection() { dome(q); upper(); } dome(p); }
/* A horn: out to the side, then up, getting thinner all the way. */
function at(t) = [r*0.9 + 100*k*sin(t*88), 0, band*1.75 + high*0.1 + 165*k*(1 - cos(t*82)) + 14*t];
module horn_(o) for (i = [0 : n - 1]) hull() { translate(at(i/n)) sphere(r = horn_width/2*(1 - 0.9*i/n) + o); translate(at((i + 1)/n)) sphere(r = horn_width/2*(1 - 0.9*(i + 1)/n) + o); }
module both(o) for (s = [0, 1]) mirror([s, 0, 0]) horn_(o);
piece("shell", "papier-mâché", iron) difference() { shell(-paper, 0); }
piece("brow band", "leather", gold) intersection() { shell(0, 2.5); translate([-300, -300, 0]) cube([600, 600, band]); }
piece("top band", "leather", gold) difference() { intersection() { shell(0, 2.5); union() { translate([-band*0.4, -300, band]) cube([band*0.8, 600, 500]); translate([-300, -band*0.4, band]) cube([600, band*0.8, 500]); } } both(0); }
for (i = [0 : studs - 1]) let(a = (i + 0.5)*360/studs) piece("stud", "wood", "#f3d27a") difference() { translate([(r + 2.5)*cos(a), (ry + 2.5)*sin(a), band/2]) scale([1, 1, 1]) sphere(d = 15); dome(2.5); }
piece("top knob", "wood", "#f3d27a") difference() { translate([0, 0, high + 5]) sphere(d = band*0.8); dome(2.5); }
for (s = [0, 1]) mirror([s, 0, 0]) {
  piece("horn", "papier-mâché", "#f5ead0") difference() { horn_(0); dome(0); translate(at(0.0)) rotate([0, 66, 0]) translate([0, 0, r*0.1 + 6]) cylinder(r = horn_width*0.9, h = 12); }
  piece("horn ring", "leather", gold) difference() { intersection() { translate(at(0.0)) rotate([0, 66, 0]) translate([0, 0, r*0.1 + 6]) cylinder(r = horn_width*0.9, h = 12); horn_(5); } dome(0); }
}
piece("nose guard", "leather", gold) translate([0, -ry - 2.5, band*0.5]) rotate([90, 0, 0]) linear_extrude(3) polygon([[-15, 8], [15, 8], [12, -46], [0, -58], [-12, -46]]);
