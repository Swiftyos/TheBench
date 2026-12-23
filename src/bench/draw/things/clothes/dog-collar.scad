// Dog collar
// also: pet collar, collar for a dog, leather dog collar, puppy collar
// A leather collar with a buckle, a ring for the lead and a bone-shaped tag for the name.
place("body");
neck = 380;       // how far it is round the neck
wide = 26;        // how wide the collar is
studs = 9;        // how many studs there are
holes = 5;        // how many holes there are
tag = 44;         // how wide the name tag is
leather = 3;      // how thick the leather is
r = neck/6.283; t = leather; k = tag/44; red = "#c8283c"; steel = "#c9ced4"; z = 46*k + 14;
module ring(a, b, h, z0 = 0) translate([0, 0, z0]) difference() { cylinder(r = b, h = h); translate([0, 0, -1]) cylinder(r = a, h = h + 2); }
/* Something flat, laid on the collar at an angle. */
module at(a) rotate(a) translate([0, 0, wide/2]) rotate([90, 0, 90]) linear_extrude(r*2) children();
translate([0, 0, z]) {
  piece("collar", "leather", red) ring(r - t, r, wide);
  piece("end of the collar", "leather", red) intersection() { ring(r, r + t, wide); difference() { rotate(196) translate([0, 0, -1]) linear_extrude(wide + 2) polygon([[0, 0], for (i = [0 : 8]) 3*r*[cos(-i*9), sin(-i*9)]]); for (i = [0 : holes - 1]) at(184 - i*11) circle(d = 5); } }
  piece("buckle", "bought", steel) intersection() { ring(r + t, r + t + 4, wide + 14, -7); at(196) { difference() { offset(3) square([24, wide + 7], center = true); square([20, wide], center = true); } square([24, 4], center = true); } }
  for (i = [0 : studs - 1]) let(a = 292 + i*(196 + 340 - 292 - 90)/max(1, studs - 1)) piece("stud", "bought", "#e3b23c") intersection() { ring(r, r + 2.5, wide); at(a) circle(d = wide*0.36); }
  piece("ring holder", "leather", "#8e1a2a") difference() { intersection() { ring(r, r + 8, wide*0.62, wide*0.38 - 1); at(270) square([18, wide], center = true); } translate([0, -r - 4.5, 0]) rotate([90, 0, 0]) rotate_extrude() translate([14, 0]) circle(d = 3.4); }
  piece("lead ring", "bought", steel) translate([0, -r - 4.5, 0]) rotate([90, 0, 0]) rotate_extrude() translate([14, 0]) circle(d = 3.4);
  piece("small ring", "bought", steel) translate([0, -r - 4.5, -17]) rotate([0, 90, 0]) rotate_extrude() translate([5, 0]) circle(d = 2);
  piece("name tag", "bought", "#e3b23c") translate([0, -r - 4.5 + 1, -31*k]) rotate([90, 0, 0]) linear_extrude(2) difference() { union() { for (s = [-1, 1], u = [-1, 1]) translate([s*15*k, u*6*k]) circle(r = 7.5*k); square([30*k, 13*k], center = true); translate([0, 31*k - 23]) circle(r = 4.5); translate([-4, 0]) square([8, 31*k - 23]); } translate([0, 31*k - 23]) circle(r = 1.7); }
}
