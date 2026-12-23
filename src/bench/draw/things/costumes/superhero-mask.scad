// Superhero mask
// also: hero mask, eye mask, domino mask, party mask, masked hero
// A mask that covers the eyes, with pointed sides, a bright edge, a lightning flash and a stretchy band that goes round the head.
place("body");
wide = 200;       // how wide it is
high = 86;        // how high it is
curve = 74;       // how far it curves back at the sides
eye = 52;         // how wide the eye holes are
flash = 62;       // how high the lightning flash is
band = 20;        // how wide the head band is
felt = 3;         // how thick the felt is
a = wide/2; h = high/2; red = "#d6263b"; yellow = "#ffcf3f"; blue = "#1f4fa3";
/* Half of the outline from the front: a point at the brow, a long point at the side, a dip over the nose. */
module half() polygon([[0, h*0.52], [a*0.16, h*0.78], [a*0.5, h*0.92], [a*0.97, h*1.35], [a*0.97, h*0.4], [a*0.86, -h*0.24], [a*0.6, -h*0.78], [a*0.32, -h*0.86], [a*0.13, -h*0.42], [0, -h*0.3]]);
module outline(o) offset(o) { half(); mirror([1, 0]) half(); }
module holes(o) for (s = [-1, 1]) translate([s*a*0.46, h*0.14]) rotate(s*14) offset(o) intersection() { translate([0, -eye*0.32]) circle(r = eye*0.6); translate([0, eye*0.32]) circle(r = eye*0.6); }
module shell(p, q) difference() { scale([1, curve/a, 1]) translate([0, 0, -200]) cylinder(r = a + q, h = 500); scale([1, curve/a, 1]) translate([0, 0, -201]) cylinder(r = a + p, h = 502); translate([-300, 0, -250]) cube([600, 300, 600]); }
module cut(p, q) intersection() { shell(p, q); rotate([90, 0, 0]) linear_extrude(300) children(); }
translate([0, 0, h]) {
  piece("mask", "felt", red) cut(0, felt) difference() { outline(-6); holes(5); }
  piece("bright edge", "felt", yellow) cut(0, felt + 1) { difference() { outline(0.01); outline(-6); } difference() { holes(5); holes(0.01); } }
  piece("flash", "felt", yellow) cut(felt, felt + 2) translate([0, h*0.3]) scale(flash/62) polygon([[4, 31], [-15, -3], [-3, -3], [-9, -31], [15, 6], [3, 6], [13, 31]]);
  ry = 121; /* The band goes round the back of the head, and its ends are sewn inside the mask. */
  piece("head band", "canvas", blue) translate([0, 0, h*0.45]) linear_extrude(band, center = true) { difference() { scale([1, ry/a]) circle(r = a); scale([1, (ry - 2)/(a - 2)]) circle(r = a - 2); translate([-300, -300]) square([600, 300]); } difference() { scale([1, curve/a]) circle(r = a); scale([1, (curve - 2)/(a - 2)]) circle(r = a - 2); translate([-300, 0]) square(600); translate([-300, -300 - curve*0.42]) square([600, 300]); } }
  piece("band slider", "bought", "#26282b") translate([-34, ry*sqrt(1 - pow(34/a, 2)) - 1, h*0.45]) rotate(20) difference() { cube([16, 9, band + 8], center = true); cube([20, 3, band + 1], center = true); }
}
