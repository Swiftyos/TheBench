// Tea strainer
// also: tea infuser, tea sieve, loose leaf tea strainer, mesh strainer
// A small cup of steel mesh in a ring, with a turned handle. It rests on the rim of your cup and catches the tea leaves as you pour.
place("desk");
bowl = 64;        // how wide the mesh is
deep = 32;        // how deep the mesh is
handle = 105;     // how long the handle is
cup = 88;         // how wide the cup is
high = 78;        // how high the cup is
saucer = 145;     // how wide the saucer is
r = bowl/2; C = cup/2; S = saucer/2; z = 6 + high; blue = "#2f7fb8"; white = "#fbfaf4";
piece("saucer", "clay", white) rotate_extrude() polygon([[0, 0], [S*0.45, 0], [S*0.5, 4], [S, 15], [S, 19], [S*0.5, 8], [S*0.42, 6], [0, 6]]);
piece("cup", "clay", blue) { translate([0, 0, 6]) rotate_extrude() polygon([[0, 0], [C*0.5, 0], [C*0.52, 6], [C*0.86, high*0.45], [C, high], [C - 4, high], [C*0.8, high*0.45], [C*0.46, 10], [0, 9]]);
  difference() { translate([0, C*0.84, 6 + high*0.58]) rotate([0, 90, 0]) rotate_extrude() translate([high*0.25, 0]) scale([0.8, 1.3]) circle(d = 8); translate([0, 0, 6]) cylinder(d1 = cup*0.6, d2 = cup*0.99, h = high + 1); } }
piece("tea", "bought", "#a8501a") translate([0, 0, 6 + high*0.45]) cylinder(r1 = C*0.79, r2 = C*0.79 + high*0.1*0.3, h = high*0.12);
translate([0, 0, z]) {
  piece("steel mesh", "bought", "#c9ced3") difference() { scale([1, 1, deep/r]) sphere(r = r); scale([1, 1, (deep - 1.5)/r]) sphere(r = r - 1.5); translate([-r, -r, 0]) cube([2*r, 2*r, 2*r]);
    for (a = [0 : 30 : 330], e = [25, 50]) rotate(a + e) rotate([0, 90 + e, 0]) translate([0, 0, r*0.4]) cylinder(d = 5, h = r, $fn = 6); }
  piece("tea leaves", "bought", "#3c2a18") translate([0, 0, -deep*0.72]) cylinder(r1 = r*0.55, r2 = r*0.78, h = deep*0.3);
  piece("steel ring", "steel", "#c9ced3") { difference() { cylinder(r = r + 6, h = 3); translate([0, 0, -1]) cylinder(r = r - 1, h = 5); } translate([-C - 8, -9, 0]) cube([C + 8 - r - 2, 18, 3]); translate([r + 2, -6, 0]) cube([C - r + 14, 12, 3]); }
  piece("handle", "hardwood", "#8a4522") translate([C + 10, 0, 1.5]) rotate([0, 90, 0]) rotate_extrude() polygon([[0, 0], [7, 0], [8, 4], [5.5, 10], [8, handle*0.45], [10, handle*0.8], [7, handle*0.97], [0, handle]]);
}
