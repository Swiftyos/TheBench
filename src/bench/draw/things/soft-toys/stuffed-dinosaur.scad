// Stuffed dinosaur
// also: plush dinosaur, toy dinosaur, soft dinosaur, long-necked dinosaur, dinosaur toy
// A soft long-necked dinosaur that stands on four fat legs, with felt plates down its back and spots on its sides.
place("floor");
long = 400;       // how long it is from nose to tail
high = 300;       // how high the head is
fat = 118;        // how fat the body is
leg = 54;         // how thick the legs are
plates = 9;       // how many plates there are down the back
plate = 36;       // how high the plates are
cloth = 3;        // how thick the furry cloth is
k = long/400; f = fat/118; g = (high - 100)/200;
/* The line through the middle, from the tail to the head: how far back, how high, how thick. */
line = [[205*k, 34, 12], [165*k, 52, 30*f], [115*k, 78, 62*f], [60*k, 100, 96*f], [0, 108, 118*f], [-55*k, 112, 104*f], [-92*k, 136, 74*f], [-116*k, 100 + 84*g, 54*f], [-130*k, 100 + 134*g, 46*f], [-142*k, 100 + 168*g, 48*f], [-172*k, 100 + 172*g, 46*f], [-192*k, 100 + 162*g, 36*f]];
module skin(o) for (i = [0 : 10]) hull() for (q = [line[i], line[i + 1]]) translate([0, q[0], q[1]]) sphere(d = q[2] + 2*o);
module legs(o) for (s = [-1, 1], y = [-52*k, 58*k]) hull() { translate([s*fat*0.3, y, 74]) sphere(d = leg + 2*o); translate([s*fat*0.38, y, leg*0.44]) scale([1, 1.08, 0.88]) sphere(d = leg + 2*o); }
module inside() { skin(-cloth); legs(-cloth); }
piece("stuffing", "foam", "#fdfbf6") inside();
piece("body", "cloth", "#57b894") difference() { skin(0); inside(); legs(0); }
for (s = [-1, 1], y = [-52*k, 58*k]) piece("leg", "cloth", "#3e9b7a") difference() { hull() { translate([s*fat*0.3, y, 74]) sphere(d = leg); translate([s*fat*0.38, y, leg*0.44]) scale([1, 1.08, 0.88]) sphere(d = leg); } inside(); }
ty = [for (i = [0 : 11]) [i, line[i][0]]]; tz = [for (i = [0 : 11]) [i, line[i][1]]]; td = [for (i = [0 : 11]) [i, line[i][2]]];
for (i = [0 : plates - 1]) { t = 0.6 + i*8.8/(plates - 1); p = [lookup(t, ty), lookup(t, tz)]; q = [lookup(t + 0.3, ty), lookup(t + 0.3, tz)]; o = [lookup(t - 0.3, ty), lookup(t - 0.3, tz)]; lean = atan2(q[1] - o[1], -(q[0] - o[0])); s = plate*(0.62 + 0.5*sin(180*i/(plates - 1)));
  piece("plate", "felt", i%2 ? "#f4a259" : "#e4572e") difference() { translate([0, p[0], p[1]]) rotate([-lean, 0, 0]) rotate([90, 0, 90]) linear_extrude(5, center = true) translate([0, lookup(t, td)/2 - 6]) polygon([[-s*0.55, 0], [s*0.55, 0], [s*0.3, s*0.7], [0, s + 5], [-s*0.3, s*0.7]]); skin(0); } }
for (s = [-1, 1]) {
  piece("eye", "bought", "#1c1d1f") translate([s*20*f, -168*k, 100 + 184*g]) sphere(d = 9);
  for (q = [[70*k, 112, 13], [22*k, 132, 17], [-24*k, 104, 14]]) piece("spot", "felt", "#f6e27f") difference() { intersection() { skin(2); translate([0, q[0], q[1]]) rotate([0, s*90, 0]) cylinder(r = q[2]*f, h = 200); } skin(0); legs(0); }
}
piece("smile", "yarn", "#2c4b3e") difference() { translate([0, -176*k, 100 + 163*g]) rotate([0, 0, 180]) rotate_extrude(angle = 180) translate([22.4*f, 0]) circle(d = 4); }
