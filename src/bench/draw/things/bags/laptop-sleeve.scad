// Laptop sleeve
// also: laptop case, tablet sleeve, computer sleeve, felt sleeve
// A thick felt envelope that keeps a laptop from being scratched. A leather strap from the back pushes onto a brass stud.
place("desk");
width = 350;      // how wide it is
height = 250;     // how high it is
room = 20;        // how thick the laptop is
felt = 5;         // how thick the felt is
flap = 80;        // how far the strap comes down the front
pocket = 130;     // how high the pocket for the charger is
b = room/2 + felt;
module body(o) hull() for (s = [-1, 1], z = [12, height - 1]) translate([s*(width/2 - 12), 0, z]) scale([1, (b + o)/(12 + o), 1]) sphere(r = 12 + o);
piece("sleeve", "felt", "#7d8597") difference() { body(0); body(-felt); translate([-width, -50, height - 1]) cube([2*width, 100, 60]); }
piece("pocket", "felt", "#525b6e") translate([0, -b, 0]) rotate([90, 0, 0]) linear_extrude(felt) difference() { translate([0, pocket/2 + 6]) offset(10) square([width*0.62 - 20, pocket - 32], center = true); translate([0, pocket + 4]) circle(r = 24); }
module side(o) hull() { translate([0, height - 6]) circle(r = b + o); translate([-b - o, height - flap - 20]) square([2*(b + o), 1]); }
piece("strap", "leather", "#b8692e") intersection() { rotate([90, 0, 90]) linear_extrude(60, center = true) difference() { side(3); side(0); translate([0, 0]) square([60, height - 45]); }
  translate([0, 50, 0]) rotate([90, 0, 0]) linear_extrude(100) hull() { translate([-30, height]) square([60, 40]); translate([0, height - flap + 24]) circle(r = 24); } }
piece("stud", "bought", "#c9a227") translate([0, -b - 3, height - flap + 24]) rotate([90, 0, 0]) { cylinder(d1 = 18, d2 = 14, h = 4); }
