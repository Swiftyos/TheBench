// Watch strap
// also: watch band, leather watch strap, wrist watch strap
// Two pieces of leather that hold a watch on the wrist. The long one goes through the buckle and two loops, and the pin fits one of its holes.
place("body");
wrist = 175;      // how far it is round the wrist
watch = 40;       // how wide the watch is
wide = 22;        // how wide the strap is at the watch
narrow = 18;      // how wide the strap is at the buckle
holes = 7;        // how many holes there are
leather = 3;      // how thick the leather is
r = wrist/6.283; t = leather; ry = r*1.12; rz = r*0.86; tan = "#9a5328"; steel = "#d5dade"; zt = rz + 1; ye = watch/2 + 3; ze = (rz + t/2)*sqrt(1 - pow(ye/(ry + t/2), 2));
/* The wrist is an oval lying along x. The strap is a slice of the skin round it. */
module oval(o, w) rotate([90, 0, 90]) linear_extrude(w, center = true) scale([1, (rz + o)/(ry + o)]) circle(r = ry + o);
module skin(a, b) difference() { oval(b, 99); oval(a, 120); }
/* Seen from above, the strap gets narrower away from the watch. */
module taper() { hull() for (z = [rz, -rz - 20]) translate([0, 0, z]) cube([z > 0 ? wide : narrow, 4*ry, 1], center = true); }
/* One half of the strap: all the way round underneath, and up to the edge of the watch. */
module half(s) { translate([-60, s > 0 ? 0 : -200, -100]) cube([120, 200, 100]); translate([-60, s > 0 ? ye : -200 - ye, -1]) cube([120, 200, 100]); }
piece("strap with the buckle", "leather", tan) intersection() { skin(0, t); taper(); half(1); }
module under() translate([-60, -200, -100]) cube([120, 200 + ry*0.52, 100 + rz*0.62]);
piece("strap with holes", "leather", tan) difference() { union() { intersection() { skin(0, t); taper(); half(-1); } intersection() { skin(t, 2*t); taper(); under(); translate([-60, -ry*0.7, -100]) cube([120, ry*1.22, 100]); } intersection() { skin(0, 2*t); taper(); translate([-60, -ry*0.74, -100]) cube([120, ry*0.06, 100]); } } for (i = [0 : holes - 1]) translate([0, -ry*0.5 + i*6.5, -100]) cylinder(d = 2.4, h = 100); }
piece("buckle", "bought", steel) difference() { intersection() { skin(2*t, 2*t + 3); translate([0, -ry*0.06, -100]) linear_extrude(100) { difference() { square([narrow + 8, 17], center = true); square([narrow + 1, 11], center = true); } square([2.4, 14], center = true); } } }
for (y = [0.2, 0.4]) piece("keeper loop", "leather", "#6b3515") intersection() { difference() { skin(-t, 3*t); intersection() { skin(0, 2*t); translate([0, 0, -60]) cube([narrow + 2.5, 200, 120], center = true); } } translate([-narrow/2 - 3, ry*y - 3, -100]) cube([narrow + 6, 6, 100]); }
translate([0, 0, zt]) {
  piece("watch", "bought", steel) { cylinder(d = watch, h = 8); translate([0, 0, 8]) cylinder(d1 = watch, d2 = watch - 4, h = 2); translate([watch/2 - 1, 0, 4.5]) rotate([0, 90, 0]) cylinder(d = 6, h = 5); for (s = [-1, 1], x = [-1, 1]) hull() { translate([x*(wide/2 + 1.6), s*watch*0.36, 4]) cube([3, 6, 7], center = true); translate([x*(wide/2 + 1.6), s*(ye + 1), ze - zt]) cube([3, 6, 5], center = true); } }
  piece("face", "bought", "#16324f") translate([0, 0, 10]) cylinder(d = watch - 5, h = 0.8);
  piece("hands", "bought", "#ffffff") translate([0, 0, 10.8]) { for (q = [[60, 0.24, 2.4], [-60, 0.36, 1.8]]) rotate(q[0]) translate([-q[2]/2, -2, 0]) cube([q[2], watch*q[1], 0.6]); cylinder(d = 4, h = 0.9); for (i = [0 : 11]) rotate(i*30) translate([-0.7, watch*0.5 - 7.5, 0]) cube([1.4, 3.6, 0.5]); }
}
