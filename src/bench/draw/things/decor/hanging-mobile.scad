// Hanging mobile
// also: baby mobile, nursery mobile, cot mobile, felt mobile
// Two crossed sticks hang from a cord, with soft felt shapes on strings below them. The slightest breeze makes it turn.
place("hung");
span = 360;       // how long the sticks are
stick = 10;       // how thick the sticks are
drop = 170;       // how far down the shapes hang
shape = 92;       // how big the shapes are
thick = 14;       // how thick the stuffed shapes are
k = shape/90;
module line(a, b, d) hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); }
module cloud() { translate([-22, 0]) circle(r = 18); translate([2, 10]) circle(r = 25); translate([26, 0]) circle(r = 17); translate([-24, -18]) square([50, 14]); }
module star() polygon([for (i = [0 : 9]) let (r = i % 2 == 0 ? 45 : 20) [r*sin(i*36), r*cos(i*36)]]);
module moon() difference() { circle(r = 42); translate([20, 10]) circle(r = 34); }
module heart() { hull() { translate([-17, 12]) circle(r = 19); translate([0, -34]) circle(r = 3); } hull() { translate([17, 12]) circle(r = 19); translate([0, -34]) circle(r = 3); } }
module toy(at, long, high, name, tint) translate(at) {
  piece("string", "rope", "#f7f4ea") line([0, 0, 0], [0, 0, -long], 1.6);
  piece(name, "felt", tint) translate([0, 0, -long - high*k + 1]) rotate([90, 0, 0]) linear_extrude(thick, center = true) offset(2) scale(k) children();
}
piece("stick", "hardwood", "#c08a50") rotate([0, 90, 0]) cylinder(d = stick, h = span, center = true);
piece("stick on top", "hardwood", "#c08a50") translate([0, 0, stick]) rotate([90, 0, 0]) cylinder(d = stick, h = span, center = true);
e = span/2 - 12;
toy([-e, 0, -stick/2 + 0.5], drop, 44, "star", "#f2b632") star();
toy([e, 0, -stick/2 + 0.5], drop*0.7, 33, "cloud", "#7fc4e0") cloud();
toy([0, -e, stick/2 + 0.5], drop*0.8, 24, "heart", "#e4572e") heart();
toy([0, e, stick/2 + 0.5], drop*1.1, 33, "blue cloud", "#5a8fd0") cloud();
toy([0, 0, -stick/2 + 0.5], drop*1.5, 41, "moon", "#ffe28a") translate([8, 0]) moon();
piece("top cord", "rope", "#f7f4ea") line([0, 0, stick*1.5 - 1], [0, 0, 150], 3);
piece("wooden bead", "bought", "#e4572e") translate([0, 0, 90]) sphere(d = 22);
piece("ring", "bought", "#c3c7cb") translate([0, 0, 165]) rotate([90, 0, 0]) rotate_extrude() translate([14, 0]) circle(d = 4);
