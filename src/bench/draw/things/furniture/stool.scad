// Stool
// also: three legged stool, milking stool, round stool, wooden stool
// A round seat on splayed legs. The rungs between the legs keep them from spreading, and three legs never wobble.
place("floor");
across = 330;     // how wide the seat is
height = 450;     // how high the seat is
seat = 40;        // how thick the seat is
leg = 40;         // how thick the legs are
splay = 95;       // how far the feet stand out
legs = 3;         // how many legs there are
holds(110, "a person", "seat");
under = height - seat; r = across/2 - leg*1.35; foot = r + splay; rung = under*0.36;
function on(i, z) = [(r + (foot - r)*(1 - z/under))*cos(i*360/legs + 90), (r + (foot - r)*(1 - z/under))*sin(i*360/legs + 90), z];
module rod(a, b, d) { v = b - a; translate(a) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v)); }
piece("seat", "hardwood", "#d58a4a") difference() {
  translate([0, 0, under]) rotate_extrude() polygon([[0, 0], [across/2 - 22, 0], [across/2, seat*0.55], [across/2 - 1, seat - 5], [across/2 - 8, seat], [0, seat]]);
  translate([0, 0, height + across*1.42]) sphere(r = across*1.45);
}
for (i = [0 : legs - 1]) piece("leg", "hardwood", "#8f5a30") rotate(i*360/legs + 90) hull() { translate([r - splay*seat*0.6/under, 0, under + seat*0.6]) cylinder(d = leg*0.72, h = 1); translate([r + splay*0.45, 0, under*0.55]) cylinder(d = leg, h = 1); translate([foot, 0, 0]) cylinder(d = leg*0.66, h = 1); }
for (i = [0 : legs - 1]) piece("rung", "hardwood", "#f0c98f") rod(on(i, rung + i*30), on(i + 1, rung + i*30), 18);
