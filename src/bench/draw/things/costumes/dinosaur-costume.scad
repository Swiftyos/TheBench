// Dinosaur costume
// also: dinosaur suit, dragon costume, dinosaur onesie, dinosaur fancy dress
// A fleece suit for a child, with a dinosaur's head for a hood, spikes down the back and a stuffed tail. It zips up the front.
place("body");
child = 1100;     // how tall the child is
chest = 300;      // how wide the chest is
tail = 480;       // how long the tail is
spikes = 13;      // how many spikes there are
spike = 66;       // how high the spikes are
teeth = 8;        // how many teeth there are
cloth = 3;        // how thick the fleece is
k = child/1100; c = chest/300; g = tail/500; green = "#4fae62"; pale = "#f4e285"; orange = "#f08a24"; white = "#fffdf5";
module torso(o) hull() { translate([0, 0, 760*k]) scale([1, 0.7, 0.7]) sphere(r = 122*c + o); translate([0, 0, 560*k]) scale([1, 0.8, 1]) sphere(r = 148*c + o); translate([0, 0, 440*k]) scale([1, 0.8, 0.8]) sphere(r = 152*c + o); }
module leg(s, o) hull() { translate([s*72*c, 0, 420*k]) sphere(r = 78*c + o); translate([s*94*c, 0, o < 0 ? 0 : 40*k]) cylinder(r = 64*c + o, h = 40*k); }
module arm(s, o) hull() { translate([s*112*c, 0, 768*k]) sphere(r = 62*c + o); translate([s*232*c, -66, 560*k]) sphere(r = 48*c + o); }
module hood(o) hull() { translate([0, 20, 985*k]) sphere(r = 130*k + o); translate([0, -36, 1008*k]) sphere(r = 118*k + o); translate([0, 0, 830*k]) scale([1, 0.86, 1]) cylinder(r = 96*c + o, h = 1); }
module snout(o) hull() { translate([0, -70, 1062*k]) sphere(r = 84*k + o); translate([0, -196, 1052*k]) scale([1.15, 1, 0.72]) sphere(r = 60*k + o); }
module face() translate([0, 0, 912*k]) rotate([90, 0, 0]) scale([0.84, 1, 1]) cylinder(r = 82*k, h = 400);
/* The line down the head, back and tail: how far back, how high, how thick. */
line = [[-60, 1030*k, 105*k], [20, 985*k, 130*k], [10, 880*k, 96*c], [0, 760*k, 88*c], [0, 620*k, 108*c], [10, 510*k, 118*c], [80*c, 440*k, 92*c], [190*g, 350*k, 76*c], [310*g, 260*k, 56*c], [420*g, 195*k, 37*c], [510*g, 165*k, 20*c], [580*g, 175*k, 8*c]];
module tail_(o) for (i = [6 : 10]) hull() for (q = [line[i], line[i + 1]]) translate([0, q[0], q[1]]) sphere(r = max(2, q[2] + o));
module foot(s, o) hull() { translate([s*94*c, 8, 34]) sphere(r = 70*c + o); translate([s*102*c, -106, 24]) sphere(r = 46*c + o); }
module zip() translate([-7, -300, 470*k]) cube([14, 300, 360*k]);
module claw(p, q, r) hull() { translate(p) sphere(r = r); translate(q) sphere(r = 3); }
module suit(o) { torso(o); for (s = [-1, 1]) { leg(s, o); arm(s, o); } }
piece("suit", "fleece", green) difference() { suit(0); suit(-cloth); hood(-cloth); tail_(0); zip(); }
piece("hood", "fleece", green) difference() { hood(0); hood(-cloth); face(); suit(0); snout(0); translate([0, 0, 700*k]) cylinder(r = 200, h = 131*k); }
piece("snout", "fleece", green) difference() { snout(0); snout(-cloth); hood(0); }
piece("snout filling", "foam", "#fdfbf6") difference() { snout(-cloth); hood(0); }
piece("tail", "fleece", green) difference() { tail_(0); tail_(-cloth); torso(-cloth); }
piece("tail filling", "foam", "#fdfbf6") difference() { tail_(-cloth); torso(-cloth); }
piece("belly", "fleece", pale) difference() { intersection() { torso(2); translate([0, 0, 610*k]) rotate([90, 0, 0]) scale([0.62, 1, 1]) cylinder(r = 172*k, h = 400); } torso(0); for (s = [-1, 1]) leg(s, 0); zip(); }
piece("zip", "bought", "#c9ced4") difference() { intersection() { torso(2.5); zip(); } torso(-cloth); hood(0); }
for (i = [0 : teeth - 1]) let(a = 200 + i*140/(teeth - 1)) piece("tooth", "felt", white) difference() { translate([52*k*cos(a), -176 + 62*k*sin(a), 984*k]) cylinder(r1 = 1.5, r2 = 14*k, h = 50*k); snout(0); }
for (s = [-1, 1]) {
  piece("eye", "felt", white) difference() { translate([s*62*k, -58, 1128*k]) sphere(r = 36*k); hood(0); snout(0); }
  piece("pupil", "bought", "#1c1d1f") translate([s*68*k, -58 - 33*k, 1138*k]) sphere(r = 13*k);
  piece("foot cover", "fleece", "#3f9150") difference() { foot(s, 0); foot(s, -cloth); translate([-500, -500, -200]) cube([1000, 1000, 200]); translate([s*94*c, 0, 30]) cylinder(r = 64*c, h = 200); }
  for (j = [-1 : 1]) { piece("toe claw", "felt", white) difference() { claw([(s*102 + j*27)*c, -138*c, 16], [(s*102 + j*33)*c, -172*c, 7], 12*c); foot(s, 0); } piece("finger claw", "felt", white) difference() { claw([s*(240 + j*18)*c, -98, 534*k], [s*(248 + j*26)*c, -128, 500*k], 11*c); arm(s, 0); } }
}
function on(t, j) = lookup(max(0, t), [for (i = [0 : 11]) [i, line[i][j]]]);
for (i = [0 : spikes - 1]) { t = 0.3 + i*10/(spikes - 1); lean = atan2(on(t + 0.4, 0) - on(t - 0.4, 0), on(t - 0.4, 1) - on(t + 0.4, 1)); h = spike*(i < 7 ? 1 : 1 - (i - 6)*0.62/(spikes - 7));
  piece("spike", "felt", i%2 ? orange : "#ffcf3f") difference() { translate([0, on(t, 0), on(t, 1)]) rotate([lean - 90, 0, 0]) rotate([90, 0, 90]) linear_extrude(8, center = true) translate([0, on(t, 2)]) polygon([[-h*0.62, -26], [h*0.62, -26], [h*0.62, 0], [0, h], [-h*0.62, 0]]); hood(0); torso(0); tail_(0); snout(0); } }
