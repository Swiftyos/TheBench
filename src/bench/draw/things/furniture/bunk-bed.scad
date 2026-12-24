// Bunk bed
// also: bunk beds, double decker bed, kids bunk bed, stacked beds
// Two single beds, one above the other, on four tall posts. A ladder goes up at one end and rails keep the top sleeper in.
place("floor");
length = 1900;    // how long each mattress is
width = 900;      // how wide each mattress is
height = 1700;    // how high the posts are
lower = 300;      // how high the lower bed is
upper = 1240;     // how high the upper bed is
slats = 14;       // how many slats there are in each bed
rungs = 4;        // how many rungs there are in the ladder
holds(100, "a person", "slat");
post = 69; rail = 27; tall = 145; mat = 130; lx = length/2 + post/2 + 8; ly = width/2 + rail + 6 - post/2; face = ly + post/2; step_out = length/2 - 75; climb = step_out - 370; guard = upper + mat + 30;
for (x = [-1, 1], y = [-1, 1]) piece("post", "wood", "#2f6f8f") translate([x*lx, y*ly, 0]) linear_extrude(height) offset(5) square(post - 10, center = true);
for (z = [lower, upper]) {
  for (y = [-1, 1]) piece("long rail", "wood", "#e2b877") translate([0, y*(face - 8 - rail/2), z - 20]) cube([2*lx - post, rail, tall], center = true);
  for (x = [-1, 1]) piece("end rail", "wood", "#e2b877") translate([x*lx, 0, z - 20]) cube([rail, 2*ly - post, tall], center = true);
  for (y = [-1, 1]) piece("slat ledge", "wood", "#c08a4d") translate([0, y*(face - 8 - rail - 14), z - 20 - 16]) cube([2*lx - post, 28, 32], center = true);
  for (i = [0 : slats - 1]) piece("slat", "wood", "#f0d9a8") translate([(i - (slats - 1)/2)*(length - 90)/(slats - 1), 0, z - 10]) cube([80, 2*(face - 8 - rail) - 4, 20], center = true);
  piece("mattress", "foam", "#f4f1ea") translate([0, 0, z]) linear_extrude(mat) offset(24) square([length - 60, width - 66], center = true);
}
for (x = [-1, 1], z = [lower + 190, lower + 330]) piece("end board", "wood", "#e2b877") translate([x*lx, 0, z]) cube([20, 2*ly - post, 95], center = true);
for (z = [guard + 48, height - 60]) {
  piece("guard rail", "wood", "#e2b877") translate([0, face - 8 - rail/2, z]) cube([2*lx - post, rail, 95], center = true);
  piece("guard rail", "wood", "#e2b877") translate([(-lx + post/2 + climb + 22)/2, -face + 8 + rail/2, z]) cube([climb + 22 + lx - post/2, rail, 95], center = true);
  for (x = [-1, 1]) piece("end guard", "wood", "#e2b877") translate([x*lx, 0, z]) cube([20, 2*ly - post, 95], center = true);
}
for (x = [climb, step_out]) piece("ladder side", "wood", "#d9654f") translate([x, -face + 8 - 13.5, (height - 20)/2]) cube([44, 27, height - 20], center = true);
for (i = [1 : rungs]) piece("rung", "hardwood", "#f0d9a8") translate([(climb + step_out)/2, -face + 8 - 13.5, i*(upper - 130)/rungs]) { cube([step_out - climb - 44, 27, 44], center = true); fillet(8, "top"); }
