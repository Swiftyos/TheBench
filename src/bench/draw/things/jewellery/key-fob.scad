// Key fob
// also: keyring, key ring, leather key fob, key chain, key holder
// A strip of leather folded round a split ring and held with a rivet, so your keys are easy to find.
place("hand");
long = 96;        // how long the leather is, folded
wide = 30;        // how wide the leather is
ring = 32;        // how wide the split ring is
key = 58;         // how long the key is
letter = 22;      // how big the letter is
leather = 3;      // how thick the leather is
t = leather; f = 3.4; r = ring/2 - 1; tan = "#b5652b"; steel = "#c9ced4"; gold = "#d9b13b"; k = key/58;
/* Seen from the side: two layers that open out into a loop where the ring goes through. */
module side(o) { hull() { translate([0, t]) circle(r = f + o); translate([-24, o < 0 ? t - 0.6 : 0]) square([1, o < 0 ? 1.2 : 2*t]); } }
module flat() hull() { translate([0, -long + wide*0.36]) circle(r = wide*0.36); for (s = [-1, 1]) translate([s*(wide/2 - 7), -long + wide*0.5]) circle(r = 7); translate([-wide/2, 0]) square([wide, 9]); }
module strap() rotate([90, 0, 90]) linear_extrude(wide, center = true) { difference() { side(0); side(-t + 0.01 > -f ? -1.8 : -1.8); } }
piece("back", "leather", tan) intersection() { union() { translate([-wide, -long - 9, 0]) cube([2*wide, long - 23 + 9, t]); strap(); } translate([0, 0, -20]) linear_extrude(60) flat(); }
piece("front", "leather", "#1f7a8c") intersection() { translate([-wide, -long - 9, t]) cube([2*wide, long - 24 + 9, t]); translate([0, 0, -20]) linear_extrude(60) flat(); }
piece("letter", "leather", "#f3d9a4") translate([0, -long*0.66, 2*t]) linear_extrude(2) text("A", size = letter, halign = "center", valign = "center");
piece("rivet", "bought", gold) translate([0, -31, 0]) { translate([0, 0, 2*t]) cylinder(d1 = 9, d2 = 6, h = 2); translate([0, 0, -1.5]) cylinder(d = 9, h = 1.5); cylinder(d = 3, h = 2*t); }
piece("split ring", "bought", steel) translate([0, r, t]) { rotate_extrude() translate([r, 0]) circle(d = 2.4); translate([0, 0, 2]) rotate_extrude() translate([r, 0]) circle(d = 2); }
piece("key", "bought", gold) rotate([0, 0, -26]) translate([0, 0, 0]) translate([r*0.84, r*1.55, t]) rotate([0, 62, -20]) translate([0, 5, 0]) linear_extrude(2.2, center = true) difference() { union() { translate([0, 5*k]) scale([1.15, 1]) circle(r = 11*k); translate([-3.4*k, 12*k]) square([6.8*k, key - 16*k]); for (i = [0 : 2]) translate([3*k, key - (22 - i*7)*k]) square([(5 - i)*k, 4.4*k]); } translate([0, -1]) circle(r = 3.6); }
