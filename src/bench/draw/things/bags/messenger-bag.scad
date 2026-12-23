// Messenger bag
// also: shoulder bag, satchel, courier bag, cross-body bag, laptop bag
// A wide bag for books or a laptop. A big flap covers the top, two buckled straps keep it shut, and it hangs from one shoulder.
place("body");
width = 370;            // how wide it is
height = 270;           // how high it is
depth = 105;            // how deep it is, front to back
flap_length = 170;      // how far the flap hangs down the front
strap = 40;             // how wide the shoulder strap is
strap_height = 330;     // how far the shoulder strap rises above the bag
cloth = 3;              // how thick the cloth is
holds(6, "books and a laptop", "bag");
a = width/2; b = depth/2; tab = width*0.27; low = height - flap_length;
module body(o) hull() for (s = [-1, 1], t = [-1, 1], z = [15, height - 15]) translate([s*(a - 15), t*(b - 15), z]) sphere(r = 15 + o);
piece("bag", "canvas", "#5f6f52") difference() { body(0); body(-cloth); translate([-width, -depth, height - 16]) cube([2*width, 2*depth, 40]); }
piece("flap", "canvas", "#93a57a") intersection() { difference() { body(cloth); body(0); }
  union() { translate([0, 0, low]) rotate([90, 0, 0]) translate([0, 0, -b]) linear_extrude(depth*2) translate([0, flap_length]) offset(28) square([width + 8 - 56, 2*flap_length - 56], center = true); translate([-width, 0, height - 45]) cube([2*width, depth, 90]); } }
for (s = [-1, 1]) {
  piece("closing strap", "leather", "#8a5a34") translate([s*tab, -b - cloth, low]) rotate([90, 0, 0]) linear_extrude(cloth) hull() { translate([-13, 0]) square([26, 75]); translate([0, -22]) circle(r = 13); }
  piece("buckle", "bought", "#c9a227") translate([s*tab, -b - 2*cloth, low + 32]) rotate([90, 0, 0]) { linear_extrude(4) difference() { offset(4) square([34, 26], center = true); square([29, 21], center = true); } translate([-1.5, -13, 0]) cube([3, 26, 4]); }
}
module loop(o) hull() { translate([0, height + strap_height - a*0.8]) scale([1, 0.8]) circle(r = a + o); translate([-a - o, 30]) square([width + 2*o, 10]); }
piece("shoulder strap", "canvas", "#3b3a36") rotate([90, 0, 0]) linear_extrude(strap, center = true) difference() { loop(cloth); loop(0); translate([-width, 0]) square([2*width, 90]); }
piece("strap slider", "bought", "#c9a227") translate([-a - cloth/2, 0, height + strap_height*0.35]) difference() { cube([9, strap + 14, 36], center = true); cube([cloth, strap, 40], center = true); for (z = [-8, 8]) translate([-6, 0, z]) cube([8, strap - 4, 10], center = true); }
