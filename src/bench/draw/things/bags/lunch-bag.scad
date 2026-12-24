// Lunch bag
// also: lunch box bag, insulated lunch bag, cool bag, snack bag
// A lined bag for a packed lunch. The top rolls down and a leather strap with a stud holds it shut.
place("desk");
width = 220;      // how wide it is
height = 230;     // how high the bag is, rolled shut
depth = 130;      // how deep it is, front to back
roll = 30;        // how thick the rolled top is
strap = 32;       // how wide the strap is
cloth = 3;        // how thick the lined cloth is
a = width/2; b = depth/2; h = height - roll;
module body(o) hull() { for (s = [-1, 1], t = [-1, 1], z = [10, h*0.55]) translate([s*(a - 12), t*(b - 12), z]) sphere(r = 10 + o); translate([0, 0, h]) cube([width - 8 + 2*o, 14 + 2*o, 2], center = true); }
piece("bag", "canvas", "#e9c46a") difference() { body(0); body(-cloth); }
piece("rolled top", "canvas", "#c99f3a") translate([0, 0, h + 1 + roll*0.4]) rotate([0, 90, 0]) linear_extrude(width - 4, center = true) difference() { scale([0.8, 1]) circle(d = roll); scale([0.8, 1]) difference() { circle(d = roll*0.66); circle(d = roll*0.5); translate([0, -roll/2]) square(roll/2); } }
top = h + roll*0.8 + 1; fall = h*0.5; lean = atan((b - 7)/(h*0.45));
module side(o) offset(o) polygon([[-b + 1, h*0.55], [-roll/2, h], [-roll/2, h + roll*0.4], [-roll*0.3, top - 1], [roll*0.3, top - 1], [roll/2, h + roll*0.4], [roll/2, h], [b - 1, h*0.55], [b - 1, h*0.38], [-b + 1, h*0.38]]);
piece("strap", "leather", "#8a4b2a") rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { side(4); side(1); translate([-b*2, -10]) square([4*b, h*0.42 + 10]); }
piece("stud", "bought", "#c9a227") translate([0, -b - 3, h*0.48]) rotate([90, 0, 0]) cylinder(d1 = 16, d2 = 12, h = 4);
piece("apple", "felt", "#d1382c") translate([-a*0.45, -b + 2, h*0.28]) rotate([90, 0, 0]) linear_extrude(4.5) { for (s = [-1, 1]) translate([s*9, 2]) scale([1, 1.15]) circle(r = 17); translate([0, -8]) circle(r = 16); }
piece("leaf", "felt", "#3f8f4f") translate([-a*0.45 + 4, -b + 2, h*0.28 + 24]) rotate([90, 0, 0]) linear_extrude(4.5) rotate(35) scale([1, 0.5]) circle(r = 13);
