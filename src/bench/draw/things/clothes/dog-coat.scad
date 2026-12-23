// Dog coat
// also: dog jacket, dog jumper, coat for a dog, pet coat, dog raincoat
// A warm coat that lies over a dog's back, with a fleece collar and a strap that does up under the belly. The lead clips to the ring on top.
place("body");
long = 400;       // how long the dog's back is
chest = 200;      // how wide the dog's chest is
tall = 250;       // how high the dog's chest is
collar = 60;      // how high the collar is
strap = 46;       // how wide the belly strap is
edge = 14;        // how wide the bound edge is
cloth = 3;        // how thick the cloth is
rx = chest/2; rz = tall/2; lean = 0.86; red = "#c8323c"; pale = "#f6ead2"; blue = "#2c5f7c"; zc = rz + 8;
/* The dog's body from tail to neck, o bigger all round. Its middle line is at height 0. */
module dog(o, y0 = 0, d = 0) translate([0, long/2 + 0.01*d, 0]) rotate([90, 0, 0]) linear_extrude(long + 0.02*d, scale = 1/lean) scale([1, (rz*lean + o)/(rx*lean + o)]) circle(r = rx*lean + o);
/* The coat seen from the side, with round corners. */
module side(o) offset(o) hull() { translate([-long/2 + 50, -rz*0.05]) circle(r = 50); translate([long/2 - 80, rz*0.02]) circle(r = 80); translate([-long/2, rz*0.5]) square([long, rz]); }
module across(o) rotate([90, 0, 90]) linear_extrude(4*rx, center = true) side(o);
module bone() for (s = [-1, 1]) { translate([s*34, 9]) circle(r = 12); translate([s*34, -9]) circle(r = 12); translate([-34, -8]) square([68, 16]); }
module slab(y0, y1) translate([-2*rx, y0, -2*rz]) cube([4*rx, y1 - y0, 4*rz]);
translate([0, 0, zc]) {
  piece("coat", "wool", red) difference() { intersection() { dog(cloth); across(-edge); } dog(0, 0, 1); }
  piece("bound edge", "cotton", pale) difference() { intersection() { dog(cloth); across(0.01); } dog(0, 0, 1); across(-edge - 0.01); }
  piece("collar", "fleece", pale) translate([0, -long/2, 0]) rotate([90 - 20, 0, 0]) difference() { linear_extrude(collar, scale = 0.84) scale([1, rz/rx]) circle(r = rx + cloth); translate([0, 0, -0.1]) linear_extrude(collar + 0.3, scale = 0.84) scale([1, rz/rx]) circle(r = rx - 2); translate([-300, -300, -9]) cube([600, 600, 0.1]); }
  piece("belly strap", "canvas", blue) difference() { intersection() { dog(cloth); slab(-strap*0.7, strap*0.3); } dog(0, 0, 1); across(0.02); }
  piece("buckle", "bought", "#26282b") difference() { intersection() { dog(cloth + 6); translate([-rx, -strap*0.2, -rz*0.62]) cube([rx*1.2, strap + 12, 36], center = true); } dog(cloth); }
  piece("bone", "felt", pale) difference() { intersection() { dog(cloth + 2); translate([-3*rx, 20, rz*0.3]) rotate([90, 0, 90]) linear_extrude(3*rx) rotate(16) bone(); } dog(cloth); }
  piece("lead ring", "bought", "#c9ced4") translate([0, -long*0.26, rz*0.95 + 16]) rotate([90, 0, 0]) rotate_extrude() translate([12, 0]) circle(d = 4);
}
