// Stacking rings
// also: ring stacker, stacking toy, rainbow rings, ring tower, baby stacker
// Fat wooden rings that drop onto a post, the biggest one first, with a ball to finish the tower.
place("floor");
rings = 6;        // how many rings there are
biggest = 132;    // how wide the biggest ring is
smallest = 72;    // how wide the smallest ring is
thick = 27;       // how thick each ring is
post = 18;        // how thick the post is
base = 156;       // how wide the base is
ball = 50;        // how big the ball on top is
foot = 27; top = foot + rings*thick; colours = ["#e23b3b", "#f28c28", "#ffcf3f", "#37a65e", "#2f7fd1", "#8a5cc2", "#ef6fa0"]; plain = "#e8c793";
piece("base", "hardwood", plain) { cylinder(d = base, h = foot); fillet(9, "top"); fillet(2, "bottom"); hole(post, depth = foot - 9); }
piece("post", "wood", "#d9b382") translate([0, 0, 9]) cylinder(d = post, h = top - 9 + ball*0.55);
/* A flat shape with round corners, turned round the post. */
for (i = [0 : rings - 1]) let(d = biggest - (biggest - smallest)*i/max(1, rings - 1)) piece("ring", "hardwood", colours[i%7])
  translate([0, 0, foot + i*thick]) rotate_extrude() translate([post/2 + 2, 0]) { square([d/2 - post/2 - 2, thick]); fillet(thick*0.4); }
piece("ball", "hardwood", colours[6]) { translate([0, 0, top + ball/2 - 2]) sphere(d = ball); cut() translate([0, 0, top - 9]) cylinder(d = post, h = 9 + ball*0.55); }
