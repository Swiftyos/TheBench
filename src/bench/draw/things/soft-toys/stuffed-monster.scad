// Stuffed monster
// also: plush monster, monster toy, friendly monster, soft monster, stuffed creature
// A round, friendly monster with one big eye, two horns, felt teeth and spots. It sits on two big feet.
place("floor");
height = 250;     // how high it is without the horns
wide = 200;       // how wide it is
eye = 84;         // how big the eye is
horn = 62;        // how long the horns are
teeth = 4;        // how many teeth there are
foot = 72;        // how big the feet are
cloth = 3;        // how thick the furry cloth is
fur = "#7a4fbf"; pale = "#b8f04a"; a = wide/2; b = height/2; zc = b + 8;
module trunk(o) translate([0, 0, zc]) hull() { translate([0, 0, -b*0.3]) scale([a/100, a*0.84/100, b*0.7/100]) sphere(r = 100 + o); translate([0, 0, b*0.34]) scale([a*0.8/100, a*0.7/100, b*0.66/100]) sphere(r = 100 + o); }
module arm(s, o) hull() { translate([s*a*0.72, 0, zc - b*0.1]) sphere(d = 44 + 2*o); translate([s*a*1.3, -16, zc + b*0.36]) sphere(d = 38 + 2*o); }
module shoe(s, o) hull() { translate([s*a*0.46, -a*0.3, foot*0.42]) scale([1, 1, 0.84]) sphere(d = foot + 2*o); translate([s*a*0.56, -a*0.86, foot*0.42]) scale([1, 1, 0.84]) sphere(d = foot + 2*o); }
module inside() { trunk(-cloth); for (s = [-1, 1]) { arm(s, -cloth); shoe(s, -cloth); } }
module mouth(o) translate([0, 0, zc - b*0.12]) rotate([90, 0, 0]) linear_extrude(300) offset(o) intersection() { translate([0, a*0.42]) circle(r = a*0.72); translate([-a, -a]) square([2*a, a]); }
piece("stuffing", "foam", "#fdfbf6") inside();
piece("body", "cloth", fur) difference() { trunk(0); inside(); mouth(0.01); for (s = [-1, 1]) { arm(s, 0); shoe(s, 0); } }
piece("mouth", "felt", "#2b1b3d") difference() { intersection() { trunk(0); mouth(0.01); } inside(); for (s = [-1, 1]) shoe(s, 0); }
for (i = [0 : teeth - 1]) let(x = (i - (teeth - 1)/2)*a*0.9/teeth) piece("tooth", "felt", "#ffffff") difference() { intersection() { trunk(4); translate([x, 0, zc - b*0.12]) rotate([90, 0, 0]) linear_extrude(300) polygon([[-a*0.36/teeth, 0], [a*0.36/teeth, 0], [0, -a*0.2]]); } trunk(0); }
piece("eye", "felt", "#ffffff") difference() { translate([0, -a*0.62, zc + b*0.4]) sphere(d = eye); trunk(0); }
piece("coloured ring", "felt", "#1fa3a3") difference() { translate([0, -a*0.62 - eye*0.3, zc + b*0.4]) sphere(d = eye*0.56); translate([0, -a*0.62, zc + b*0.4]) sphere(d = eye); }
piece("pupil", "bought", "#17171a") difference() { translate([0, -a*0.62 - eye*0.44, zc + b*0.4]) sphere(d = eye*0.3); translate([0, -a*0.62 - eye*0.3, zc + b*0.4]) sphere(d = eye*0.56); }
for (s = [-1, 1]) {
  piece("arm", "cloth", fur) difference() { arm(s, 0); inside(); }
  piece("foot", "cloth", pale) difference() { shoe(s, 0); inside(); }
  piece("horn", "felt", "#f7a531") difference() { translate([s*a*0.42, 0, zc + b*0.78]) rotate([0, s*22, 0]) for (i = [0 : 3]) translate([0, 0, i*horn/4]) cylinder(r1 = 21 - i*5, r2 = 17 - i*5, h = horn/4 + (i == 0 ? 0 : 0)); trunk(0); }
  for (q = [[0.86, 0.5], [0.95, -0.1], [0.72, -0.62]]) piece("spot", "felt", pale) difference() { intersection() { trunk(2); translate([s*a*0.6, 0, zc + b*q[1]*0.8]) rotate([0, s*90, 0]) translate([0, a*0.22*(q[0] - 0.8)*10, 0]) cylinder(r = 15 + 5*q[1], h = 300); } trunk(0); arm(s, 0); }
}
