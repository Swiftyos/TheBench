// Gauntlet
// also: armoured glove, armored glove, knight glove, foam gauntlet, costume glove
// A black glove with foam plates over the back of the hand and each finger joint, and a wide cuff. Make a second one as its mirror image.
place("body");
hand = 92;        // how wide the hand is
fingers = 76;     // how long the longest finger is
cuff = 130;       // how long the cuff is
flare = 1.45;     // how much wider the cuff gets at the elbow end
foam = 4;         // how thick the foam plates are
cloth = 2.5;      // how thick the glove is
w = hand/2; r = hand*0.115; palm = hand*1.05; z = cuff + palm; pitch = hand*0.245; wr = w*0.86;
long = [0.82, 1, 0.94, 0.72];
module glove(o) {
  hull() { translate([0, 0, cuff - 30]) scale([1, 0.8, 1]) cylinder(r = wr*0.86 + o, h = 10); for (s = [-1, 1]) translate([s*(w - 15), 0, z - 12]) rotate([90, 0, 0]*0) sphere(r = 15 + o); translate([-w + 13, 0, cuff + palm*0.4]) sphere(r = 15 + o); }
  for (i = [0 : 3]) hull() { translate([(i - 1.5)*pitch, 0, z - 14]) sphere(r = r + o); translate([(i - 1.5)*pitch, 0, z + fingers*long[i] - r]) sphere(r = r + o); }
  hull() { translate([-w + 14, 0, cuff + palm*0.3]) sphere(r = 14 + o); translate([-w - 30, -8, z - 8]) sphere(r = r + o); }
}
piece("glove", "cotton", "#2a2d34") difference() { glove(0); glove(-cloth); translate([0, 0, cuff - 80]) cube([200, 200, 100], center = true); }
module plate(a, b) translate([0, 0, a]) linear_extrude(b - a) difference() { circle(r = r + foam); circle(r = r); translate([-50, r*0.25]) square(100); }
for (i = [0 : 3]) translate([(i - 1.5)*pitch, 0, 0]) for (k = [0 : 2]) let(l = fingers*long[i]) piece("finger plate", "foam", k%2 ? "#c9ced4" : "#aab2ba") intersection() { plate(z + 6 + k*(l - 8)/3, z + 3 + (k + 1)*(l - 8)/3); translate([-pitch/2 + 0.2, -50, 0]) cube([pitch - 0.4, 100, 999]); }
piece("hand plate", "foam", "#c9ced4") difference() { translate([0, 0, cuff + 4]) linear_extrude(palm - 10) difference() { scale([1, 0.5]) circle(r = w + foam); scale([1, (w*0.5)/w]) circle(r = w); translate([-100, -w*0.12]) square(200); } glove(0); }
piece("knuckle plate", "foam", "#d4a72c") difference() { hull() for (i = [0 : 3]) translate([(i - 1.5)*pitch, -w*0.34, z - 8]) sphere(r = 10); glove(0); translate([-100, -w*0.5 + 0.01, cuff]) cube([200, 200, palm]); }
piece("cuff", "foam", "#aab2ba") scale([1, 0.8, 1]) difference() { cylinder(r1 = wr*flare + foam, r2 = wr*0.86 + foam, h = cuff - 21); translate([0, 0, -0.01]) cylinder(r1 = wr*flare, r2 = wr*0.86, h = cuff - 20.98); }
