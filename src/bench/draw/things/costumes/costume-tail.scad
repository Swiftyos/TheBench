// Costume tail
// also: fox tail, animal tail, tail to wear, fancy dress tail, cat tail
// A big bushy fox tail with a white tip, stuffed so it swings, on a belt that ties round your waist.
place("body");
long = 460;       // how long the tail is
fat = 142;        // how fat the tail is
tip = 0.34;       // how big the white tip is, as a share of the tail
waist = 700;      // how far it is round the waist
belt = 32;        // how wide the belt is
bow = 78;         // how long the ends of the belt are
cloth = 3;        // how thick the furry cloth is
k = long/460; f = fat/142; rx = waist/6.283*1.14; ry = rx*0.74; z = 430*k; n = 16; fur = "#e8742c"; white = "#fdf6ea"; dark = "#4a2a18";
/* The line down the middle of the tail, and how fat it is on the way. */
line = [[0, 0, 0], [28, -34, 0.3], [66, -104, 0.62], [104, -190, 0.92], [142, -270, 1], [196, -334, 0.9], [264, -366, 0.68], [330, -366, 0.4], [382, -346, 0.08]]; m = len(line) - 1;
function at(t, j) = lookup(t*m, [for (i = [0 : m]) [i, line[i][j]]]);
function pos(t) = [0, ry + 14 + at(t, 0)*k, z + at(t, 1)*k];
function rad(t) = max(3, fat/2*at(t, 2) + 9*(1 - t)*(t < 0.1 ? 1 : 0));
module tail(o, a = 0, b = 1) for (i = [0 : n - 1]) if (i/n >= a - 0.001 && (i + 1)/n <= b + 0.001) hull() { translate(pos(i/n)) sphere(r = max(1, rad(i/n) + o)); translate(pos((i + 1)/n)) sphere(r = max(1, rad((i + 1)/n) + o)); }
cut = round((1 - tip)*n)/n;
/* The white tip starts in a zigzag, so its edge looks like fur. */
module end() { p = pos(cut); q = pos(min(1, cut + 1/n)); d = (q - p)/norm(q - p); translate(p) rotate([-atan2(d[2], d[1]), 0, 0]) rotate([-90, 0, 0]) for (i = [0 : 8]) rotate(i*40) linear_extrude(400) translate([0, 0]) polygon([[0, 0], 200*[cos(-20), sin(-20)], 200*[cos(20), sin(20)]]); }
module spikes() { p = pos(cut); q = pos(min(1, cut + 1/n)); d = (q - p)/norm(q - p); translate(p) rotate([-atan2(d[2], d[1]), 0, 0]) rotate([-90, 0, 0]) for (i = [0 : 9]) rotate(i*36) translate([rad(cut)*0.9, 0, 1]) rotate([90, 0, 90]) linear_extrude(60, center = true) polygon([[-rad(cut)*0.33, 0], [rad(cut)*0.33, 0], [0, -46*f]]); }
module white_() { end(); spikes(); }
piece("stuffing", "foam", "#fdfbf6") tail(-cloth);
piece("tail", "cloth", fur) difference() { tail(0); tail(-cloth); white_(); translate([0, 0, z - belt/2 - 9]) linear_extrude(belt + 18) scale([1, (ry + 6)/(rx + 6)]) circle(r = rx + 6); }
piece("white tip", "cloth", white) difference() { intersection() { tail(0); white_(); } tail(-cloth); }
module oval(o, h) translate([0, 0, z - h/2]) linear_extrude(h) scale([1, (ry + o)/(rx + o)]) circle(r = rx + o);
piece("belt", "canvas", dark) difference() { oval(cloth, belt); oval(0, belt + 2); }
piece("belt loop", "leather", "#a8501f") difference() { intersection() { oval(cloth*3, belt + 14); translate([0, ry, z]) cube([58, 90, belt + 14], center = true); } oval(0, belt + 20); oval(cloth, belt); tail(-cloth); }
piece("knot", "canvas", dark) translate([0, -ry - 9, z]) { sphere(d = 26); for (s = [-1, 1]) { hull() { translate([s*5, 0, 0]) sphere(d = 9); translate([s*bow*0.34, -5, -bow]) cube([belt*0.6, 3, 4], center = true); } translate([s*25, -2, 6]) rotate([90, s*20, 0]) linear_extrude(12, center = true) difference() { scale([1.5, 1]) circle(r = 15); scale([1.5, 1]) circle(r = 11.5); } } }
