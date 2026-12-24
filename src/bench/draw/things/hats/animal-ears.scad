// Animal ears
// also: cat ears, fox ears, wolf ears, ear headband, costume ears
// Two furry pointed ears on a headband that goes from ear to ear.
place("body");
wide = 134;       // how wide the headband is
height = 128;     // how high the headband is
ear = 82;         // how high the ears are
spread = 31;      // how far each ear sits from the middle, degrees
band = 14;        // how wide the band is
a = wide/2; mid = height - a;
module arch(o) hull() { translate([0, mid]) circle(r = a + o); translate([0, a*0.5]) scale([0.94, 1]) circle(r = a + o); }
piece("headband", "printed plastic", "#2b2d33") rotate([90, 0, 0]) linear_extrude(band, center = true) difference() { arch(3); arch(0); translate([-a*2, -a*2]) square([a*4, a*2]); }
module leaf(k, d) hull() { translate([0, 0, ear*k]) sphere(r = d*0.7); for (s = [-1, 1]) translate([s*ear*0.42*k, d*0.2, 0]) sphere(r = d); translate([0, 6, ear*0.2]) sphere(r = d*1.6); }
for (s = [-1, 1]) translate([0, 0, mid]) rotate([0, s*spread, 0]) translate([0, 0, a + 3]) {
  piece("ear", "fleece", "#e07a2f") difference() { leaf(1, 5); translate([0, -14, 4]) scale([1, 1, 1]) leaf(0.74, 8); translate([-60, -40, -30]) cube([120, 80, 30]); }
  piece("inner ear", "felt", "#f8e6d0") intersection() { difference() { leaf(0.99, 4.9); translate([0, 0, -30]) translate([-60, -40, 0]) cube([120, 80, 30]); } translate([0, -14, 4]) difference() { leaf(0.74, 8); translate([0, -3, 0]) leaf(0.74, 8); } }
  piece("tip", "fleece", "#4a2c1d") translate([0, 0, ear*0.99]) scale([1, 0.9, 1.5]) sphere(r = 5.5);
}
