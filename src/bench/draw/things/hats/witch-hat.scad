// Witch hat
// also: wizard hat, pointed hat, sorcerer hat, halloween hat
// A tall felt cone with a bent tip and a wide floppy brim, with a band and a big square buckle.
place("body");
round = 580;      // how far it is round the head
height = 330;     // how high it is
brim = 125;       // how wide the brim is
bend = 85;        // how far the tip bends over to the side
band = 42;        // how wide the band is
felt = 3;         // how thick the felt is
r = round/2/PI;
// How high, how far to the side, how wide and how tilted the cone is on its way up.
p = [[0, 0, r, 0], [0.3, 0, r*0.7, 0], [0.42, 0.02, r*0.6, 4], [0.62, 0.1, r*0.4, 12], [0.7, 0.14, r*0.36, 20], [0.86, 0.42, r*0.2, 38], [0.98, 0.95, r*0.05, 60]];
module slice(q, o) translate([q[1]*bend, 0, q[0]*height]) rotate([0, q[3], 0]) cylinder(r = max(0.6, q[2] + o), h = 0.5);
module cone(o) for (i = [0 : 5]) hull() { slice(p[i], o); slice(p[i + 1], o); }
module wave(o, z0) rotate_extrude() polygon([[r - felt, z0], [r + brim*0.35, z0 + 6], [r + brim*0.7, z0 - 2], [r + brim + o, z0 - 20], [r + brim + o, z0 - 20 + felt], [r + brim*0.7, z0 - 2 + felt], [r + brim*0.35, z0 + 6 + felt], [r - felt, z0 + felt]]);
piece("cone", "felt", "#3d2a5c") difference() { cone(0); difference() { cone(-felt); translate([0, 0, height*0.84]) cylinder(r = 300, h = height); } translate([0, 0, -2]) cylinder(r = r - felt, h = 3); wave(0, 0); }
piece("brim", "felt", "#33224d") wave(0, 0);
piece("band", "felt", "#7cb518") intersection() { difference() { cone(3); cone(0); } translate([0, 0, 9]) cylinder(r = r*2, h = band); }
lean = atan(r*0.3/(height*0.3));
piece("buckle", "bought", "#e8b923") translate([0, -r + (9 + band/2)*tan(lean) - 3, 9 + band/2]) rotate([90 - lean, 0, 0]) { linear_extrude(4) difference() { offset(3) square([band*1.05, band*1.05], center = true); offset(1) square([band*0.66, band*0.66], center = true); } translate([-2, -band*0.42, 0]) cube([4, band*0.84, 4]); }
for (q = [[-52, 0.44, 26], [40, 0.52, 20], [150, 0.36, 24], [215, 0.52, 18]]) piece("star", "felt", "#f6c945") intersection() { difference() { cone(1.5); cone(0); } translate([0, 0, height*q[1]]) rotate([90, 0, q[0]]) linear_extrude(r*2) polygon([for (i = [0 : 9]) (i%2 ? 0.42 : 1)*q[2]*0.75*[sin(i*36), cos(i*36)]]); }
