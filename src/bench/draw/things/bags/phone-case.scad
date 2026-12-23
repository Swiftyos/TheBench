// Phone case
// also: phone cover, mobile phone case, smartphone case, bumper case
// A thin bendy shell that clips round a phone, with holes for the camera, the buttons and the cable, and a loop for the wrist.
place("hand");
width = 76;       // how wide the phone is
height = 156;     // how high the phone is
thick = 9;        // how thick the phone is
wall = 2;         // how thick the case is
camera = 38;      // how big the hole for the camera is
corner = 13;      // how round the corners are
module slab(o, y0, y1) translate([0, y1, height/2 + wall]) rotate([90, 0, 0]) linear_extrude(y1 - y0) offset(corner + o) square([width - 2*corner, height - 2*corner], center = true);
module bay(o) offset(9 + o) square(camera - 18, center = true);
piece("shell", "rubber", "#2ec4b6") difference() {
  union() { slab(wall, -wall, thick + 1.6); translate([-width/2 + 8 + camera/2, -wall, height + wall - 8 - camera/2]) rotate([90, 0, 0]) linear_extrude(1.6) bay(2.5); }
  slab(0, 0, thick); slab(-2.5, 0, thick + 10);
  translate([-width/2 + 8 + camera/2, 1, height + wall - 8 - camera/2]) rotate([90, 0, 0]) linear_extrude(10) bay(0);
  for (z = [0.62, 0.74]) translate([-width/2 - wall, thick*0.5, height*z]) cube([10, 4, 13], center = true);
  translate([width/2 + wall, thick*0.5, height*0.68]) cube([10, 4, 18], center = true);
  translate([0, thick*0.5, 0]) cube([16, 6, 20], center = true);
}
for (i = [0 : 2]) piece("stripe", "rubber", ["#ff9f1c", "#fdf1d6", "#e4572e"][i]) intersection() { slab(wall - 1, -wall - 1, -wall); translate([0, -wall - 2, height*0.2 + i*14]) rotate([0, -28, 0]) cube([4*width, 6, 14], center = true); }
piece("wrist loop", "rope", "#e4572e") { translate([-width/2 + 5, thick*0.5, -1]) cylinder(d = 4, h = 5); translate([-width/2 + 5, thick*0.5, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { hull() { circle(d = 6); translate([0, -height*0.62]) circle(d = 46); } hull() { translate([0, -5]) circle(d = 1.6); translate([0, -height*0.62]) circle(d = 38); } } }
