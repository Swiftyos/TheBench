// Gloves
// also: glove, leather gloves, winter gloves, driving gloves
// A soft leather glove with raised seams on the back and a strap that buttons at the wrist. This is one of the pair: make the other as its mirror image.
place("body");
hand = 90;        // how wide the hand is
palm = 105;       // how high the palm is
fingers = 80;     // how long the longest finger is
cuff = 62;        // how high the cuff is
strap = 18;       // how wide the wrist strap is
leather = 2;      // how thick the leather is
w = hand/2; r = hand*0.118; z = cuff + palm; p = hand*0.247; wr = w*0.8;
long = [0.84, 1, 0.94, 0.74]; lean = [-5, -1.5, 2, 6];
module finger(i, o) hull() { translate([(i - 1.5)*p, 0, z - 14]) sphere(r = r + o); translate([(i - 1.5)*p + sin(lean[i])*fingers, 0, z + fingers*long[i] - r]) sphere(r = r*0.94 + o); }
module skin(o) {
  hull() { translate([0, 0, cuff]) scale([1, 0.62, 1]) cylinder(r = wr + o, h = 1, center = true); for (i = [0, 3]) translate([(i - 1.5)*p, 0, z - 14]) sphere(r = r*1.12 + o); translate([-w*0.72, 0, cuff + palm*0.42]) sphere(r = r*1.3 + o); translate([0, 0, cuff + palm*0.5]) scale([1, 0.36, 1]) sphere(r = w*0.96 + o); }
  for (i = [0 : 3]) finger(i, o);
  hull() { translate([-w*0.62, 0, cuff + palm*0.36]) sphere(r = r*1.35 + o); translate([-w - 26, -12, z - 6]) sphere(r = r*1.02 + o); }
  hull() { translate([0, 0, cuff]) scale([1, 0.62, 1]) cylinder(r = wr + o, h = 1, center = true); translate([0, 0, o < 0 ? -1 : 0]) scale([1, 0.66, 1]) cylinder(r = wr*1.14 + o, h = 1); }
}
module low() translate([-200, -200, -2]) cube([400, 400, 16]);
piece("glove", "leather", "#8a4b2a") difference() { skin(0); skin(-leather); low(); }
piece("lined edge", "fleece", "#f3e6cf") difference() { intersection() { skin(0); low(); } skin(-leather); }
for (i = [-1 : 1]) piece("raised seam", "leather", "#6d3820") difference() { hull() { translate([i*p, -w*0.3, z - 26]) sphere(d = 5); translate([i*p*0.7, -w*0.36, cuff + palm*0.32]) sphere(d = 4); translate([i*p, -r*0.9, z - 26]) sphere(d = 4); } skin(0); }
piece("strap", "leather", "#6d3820") difference() { translate([0, 0, cuff - strap/2]) scale([1, 0.62, 1]) cylinder(r = wr + 5.5, h = strap); skin(0); translate([-200, 0, 0]) cube([400, 200, 400]); }
piece("button", "bought", "#d9b13b") translate([w*0.36, -(wr + 5.5)*0.62*sqrt(1 - pow(w*0.36/(wr + 5.5), 2)) + 1, cuff]) rotate([90, 0, 15]) cylinder(d1 = 13, d2 = 10, h = 4);
