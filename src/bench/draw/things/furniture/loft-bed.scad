// Loft bed
// also: high bed, high sleeper, cabin bed, loft bed with desk
// A bed up high on four posts, with a rail all round, a ladder at the front, and a desk and a shelf in the space underneath.
place("floor");
length = 1900;    // how long the mattress is
width = 900;      // how wide the mattress is
bed = 1450;       // how high the bed is
desk = 730;       // how high the desk is
slats = 14;       // how many slats there are
rungs = 5;        // how many rungs there are in the ladder
holds(100, "a person", "slat");
post = 69; rail = 27; tall = 145; mat = 120; height = bed + mat + 260; lx = length/2 + post/2 + 8; ly = width/2 + rail + 6 - post/2; face = ly + post/2; step_out = length/2 - 75; climb = step_out - 370; in = 2*lx - post; guard = bed + mat + 72;
for (x = [-1, 1], y = [-1, 1]) piece("post", "wood", "#e8e0cf") translate([x*lx, y*ly, 0]) linear_extrude(height) offset(5) square(post - 10, center = true);
for (y = [-1, 1]) piece("long rail", "wood", "#d9a866") translate([0, y*(face - 8 - rail/2), bed - 32]) cube([in, rail, tall], center = true);
for (x = [-1, 1]) piece("end rail", "wood", "#d9a866") translate([x*lx, 0, bed - 32]) cube([rail, 2*ly - post, tall], center = true);
for (y = [-1, 1]) piece("slat ledge", "wood", "#c08a4d") translate([0, y*(face - 8 - rail - 14), bed - 36]) cube([in, 28, 32], center = true);
for (i = [0 : slats - 1]) piece("slat", "wood", "#f0d9a8") translate([(i - (slats - 1)/2)*(length - 90)/(slats - 1), 0, bed - 10]) cube([80, 2*(face - 8 - rail) - 4, 20], center = true);
piece("mattress", "foam", "#6fa3b8") translate([0, 0, bed]) linear_extrude(mat) offset(24) square([length - 60, width - 66], center = true);
for (z = [guard, height - 60]) {
  piece("guard rail", "wood", "#d9a866") translate([0, face - 8 - rail/2, z]) cube([in, rail, 95], center = true);
  piece("guard rail", "wood", "#d9a866") translate([(climb + 22 - in/2)/2, -face + 8 + rail/2, z]) cube([climb + 22 + in/2, rail, 95], center = true);
  for (x = [-1, 1]) piece("end guard", "wood", "#d9a866") translate([x*lx, 0, z]) cube([20, 2*ly - post, 95], center = true);
}
for (x = [climb, step_out]) piece("ladder side", "wood", "#e07a3f") translate([x, -face + 8 - 13.5, (height - 20)/2]) cube([44, 27, height - 20], center = true);
for (i = [1 : rungs]) piece("rung", "hardwood", "#f0d9a8") translate([(climb + step_out)/2, -face + 8 - 13.5, i*(bed - 140)/rungs]) { cube([step_out - climb - 44, 27, 44], center = true); fillet(8, "top"); }
piece("desk top", "wood", "#e07a3f") translate([0, face - 8 - rail - 260, desk - 10]) cube([in, 520, 20], center = true);
for (y = [face - 8 - rail/2, face - 8 - rail - 480]) piece("desk rail", "wood", "#d9a866") translate([0, y, desk - 20 - (y > 0 ? 25 : 40)]) cube([in, rail, y > 0 ? 90 : 80], center = true);
for (x = [-1, 1]) piece("desk end", "wood", "#d9a866") translate([x*lx, 0, desk - 60]) cube([rail, 2*ly - post, 80], center = true);
piece("book shelf", "wood", "#e07a3f") translate([0, face - 8 - 110, desk + 330]) cube([in, 220, 20], center = true);
