// Plant stand
// also: pot stand, plant holder, flower pot stand, indoor plant stand
// Four legs round a crossed base that a flower pot sits in, so the plant is up where it can be seen.
place("floor");
pot = 250;        // how wide the pot is
pot_height = 230; // how high the pot is
height = 420;     // how high the legs are
sits = 230;       // how high the pot sits off the floor
leg = 30;         // how thick the legs are
leaves = 11;      // how many leaves there are on the plant
holds(12, "a pot of wet soil", "cross bar");
r = pot/2; at = r + leg/2 + 1; bar = 40; t = leg*0.72;
for (a = [0 : 90 : 270]) piece("leg", "hardwood", "#a9713b") rotate(a + 45) translate([at, 0, 0]) hull() { translate([0, 0, sits - bar]) cube([leg, leg, 1], center = true); translate([0, 0, height - 1]) cylinder(d = leg*0.66, h = 1); translate([0, 0, 0]) cylinder(d = leg*0.66, h = 1); }
piece("cross bar", "hardwood", "#8f5a30") rotate(45) translate([0, 0, sits - bar/2]) difference() { cube([2*at - leg + 4, t, bar], center = true); translate([0, 0, bar/4]) cube([t, t + 2, bar/2 + 0.01], center = true); }
piece("cross bar", "hardwood", "#8f5a30") rotate(135) translate([0, 0, sits - bar/2]) difference() { cube([2*at - leg + 4, t, bar], center = true); translate([0, 0, -bar/4]) cube([t, t + 2, bar/2 + 0.01], center = true); }
piece("pot", "clay", "#f1ece0") translate([0, 0, sits]) difference() {
  rotate_extrude() polygon([[0, 0], [r*0.78, 0], [r*0.84, 6], [r - 2, pot_height - 4], [r - 4, pot_height], [r - 12, pot_height], [r - 14, pot_height - 30], [r*0.84 - 12, 12], [0, 12]]);
  translate([0, 0, -1]) cylinder(d = 20, h = 20);
}
piece("soil", "soil", "#4a3426") translate([0, 0, sits + 12]) cylinder(r1 = r*0.84 - 13, r2 = r - 16, h = pot_height - 60);
for (i = [0 : leaves - 1]) piece("leaf", "plants", i % 3 ? "#3f8f4f" : "#5fae5f") translate([r*0.32*cos(i*137), r*0.32*sin(i*137), sits + pot_height - 60]) rotate([0, 8 + (i*7) % 24, i*137]) scale([0.16, 1, 1]) hull() { cylinder(d = 24, h = 1); translate([0, 0, pot*0.75]) sphere(d = 62); translate([0, 0, pot*(1.25 + (i % 4)*0.12)]) sphere(d = 8); }
