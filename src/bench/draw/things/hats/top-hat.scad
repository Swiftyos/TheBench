// Top hat
// also: magician hat, tall hat, steampunk hat, snowman hat, ringmaster hat
// A tall stiff hat with a flat top and a brim that curls up at the sides, with a wide ribbon and a feather.
place("body");
round = 580;      // how far it is round the head
height = 150;     // how high the crown is
brim = 52;        // how wide the brim is
flare = 1.1;      // how much wider the top is than the bottom
band = 38;        // how wide the ribbon is
felt = 3;         // how thick the felt is
r = round/2/PI; n = 72; curl = 24;
function side(q) = r*(1 + (flare - 1)*pow(q, 2) - 0.035*sin(q*180));
module tube(o, z0, z1) rotate_extrude() polygon(concat([[0, z0]], [for (i = [0 : 10]) let(q = (z0 + (z1 - z0)*i/10)/height) [side(q) + o, z0 + (z1 - z0)*i/10]], [[0, z1]]));
scale([0.92, 1.08, 1]) {
  piece("crown", "felt", "#24262d") difference() { tube(0, 0, height); tube(-felt, -1, height - felt); }
  piece("top", "felt", "#24262d") translate([0, 0, height]) rotate_extrude() polygon([[0, 0], [side(1), 0], [side(1) + 2, 1.5], [side(1), felt], [0, felt]]);
  piece("ribbon", "ribbon", "#b3202c") difference() { tube(2, felt, felt + band); tube(0, 0, felt + band + 1); }
  // The brim curls up at the sides and dips in front.
  function up(q, a) = pow(q, 2)*curl*(1.3*pow(cos(a), 2) - 0.3);
  piece("brim", "felt", "#24262d") polyhedron([for (j = [0 : 9], i = [0 : n - 1]) let(a = i*360/n, k = j < 5 ? j : 9 - j, q = k/4) [(r + brim*q)*cos(a), (r + brim*q)*sin(a), up(q, a) + (j < 5 ? 0 : felt)]],
    [for (j = [0 : 9], i = [0 : n - 1]) let(p = j*n, s = ((j + 1)%10)*n, b = (i + 1)%n) [p + i, s + i, s + b, p + b]]);
}
piece("feather", "bought", "#2a9d8f") translate([-r*0.92 - 3, -8, felt + band*0.5]) rotate([18, -8, 0]) { hull() { cylinder(d = 3, h = 5); translate([0, 0, 40]) scale([0.18, 1, 1]) cylinder(r = 13, h = 1); } hull() { translate([0, 0, 40]) scale([0.18, 1, 1]) cylinder(r = 13, h = 1); translate([0, 8, 118]) scale([0.16, 0.7, 1]) sphere(r = 12); } }
