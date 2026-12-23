// Headphone stand
// also: headset stand, headphone holder, headphone hanger, headset holder
// A post on a heavy base with a rounded top, as wide as a head, so the headband keeps its shape.
place("desk");
height = 270;     // how high it is
base = 150;       // how wide the base is
thick = 27;       // how thick the wood is
post = 60;        // how wide the post is
saddle = 90;      // how wide the rounded top is
lean = 0;
band = 165;       // how wide the headphones are
holds(1, "headphones", "saddle");
r = saddle/2; zs = height - r*0.55; rb = band/2; zb = height - rb;
piece("base", "hardwood", "#a9713b") linear_extrude(thick) offset(18) square([base - 36, base*0.8 - 36], center = true);
piece("post", "hardwood", "#c98f52") translate([0, 0, thick]) linear_extrude(zs - thick + 4) offset(4) square([thick - 8, post - 8], center = true);
piece("saddle", "hardwood", "#a9713b") translate([0, 0, zs - r*0.45]) rotate([90, 0, 0]) linear_extrude(post + 12, center = true) intersection() { circle(r = r); translate([-r, r*0.2]) square([2*r, r]); }
piece("headband", "bought", "#2b2f33") translate([0, 0, zb]) rotate([90, 0, 0]) linear_extrude(26, center = true) difference() { circle(r = rb + 5); circle(r = rb); translate([-200, -400 - 6]) square([400, 400]); }
piece("headband pad", "bought", "#c8553d") translate([0, 0, zb]) rotate([90, 0, 0]) linear_extrude(30, center = true) intersection() { difference() { circle(r = rb + 11); circle(r = rb + 5); } polygon([[0, 0], [-rb, 1.6*rb], [rb, 1.6*rb]]); }
for (s = [-1, 1]) translate([s*(rb + 2.5), 0, zb - 6]) {
  piece("slider", "bought", "#aeb7bc") translate([0, 0, -14]) cube([4, 16, 40], center = true);
  piece("ear cup", "bought", "#2b2f33") translate([0, 0, -44]) rotate([0, s*90, 0]) scale([1.2, 1, 1]) { cylinder(d = 66, h = 14); translate([0, 0, 14]) cylinder(d1 = 66, d2 = 46, h = 8); }
  piece("ear pad", "bought", "#c8553d") translate([0, 0, -44]) rotate([0, -s*90, 0]) scale([1.2, 1, 1]) rotate_extrude() translate([23, 8]) scale([1, 0.9]) circle(d = 20);
}
