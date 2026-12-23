// Jetpack
// also: toy jetpack, rocket pack, jet pack prop, space backpack, cardboard jetpack
// Two cardboard tubes painted like rockets, with bright felt streamers underneath and straps to wear them on your back. It's for dressing up.
place("body");
high = 330;       // how high the tubes are
tank = 104;       // how wide each tube is
nose = 82;        // how high the pointed tops are
streamer = 170;   // how long the streamers are
strap = 40;       // how wide the shoulder straps are
back = 230;       // how far the straps reach
card = 4;         // how thick the cardboard is
r = tank/2; x0 = r + 9; z0 = streamer + 62; red = "#e4344f"; yellow = "#ffcf3f"; silver = "#d5dbe1"; dark = "#2b3240"; blue = "#2f7fd1"; board = 7; yb = r;
module cone(r1, r2, h, t) difference() { cylinder(r1 = r1, r2 = r2, h = h); translate([0, 0, -0.01]) cylinder(r1 = r1 - t, r2 = max(0.1, r2 - t), h = h - (r2 > 10 ? -1 : t)); }
for (s = [-1, 1]) translate([s*x0, 0, z0]) {
  piece("tube", "cardboard", silver) difference() { cylinder(r = r, h = high); translate([0, 0, -1]) cylinder(r = r - card, h = high + 2); }
  for (z = [0.14, 0.8]) piece("band", "foam", red) translate([0, 0, high*z]) difference() { cylinder(r = r + 2, h = 26); translate([0, 0, -1]) cylinder(r = r, h = 30); }
  piece("nose cone", "card", red) translate([0, 0, high]) { cone(r, 3, nose, 1.5); }
  piece("bottom", "cardboard", dark) translate([0, 0, -7]) cylinder(r = r, h = 7);
  piece("nozzle", "card", dark) translate([0, 0, -7 - 48]) cone(r*0.92, r*0.5, 48, 1.5);
  piece("streamer block", "foam", "#ff7a35") translate([0, 0, -7 - 48 - 8]) cylinder(r = r*0.8, h = 8);
  /* Three layers of streamers, one inside the other. */
  for (q = [["outer streamer", 0.76, 0.74, "#ff7a35", 7], ["middle streamer", 0.54, 0.88, yellow, 6], ["inner streamer", 0.3, 1, "#fff3b8", 5]]) piece(q[0], "felt", q[3]) translate([0, 0, -63]) for (i = [0 : q[4] - 1]) rotate(i*360/q[4]) translate([r*q[1] - 3, 0, 0]) rotate([90, 0, 90]) linear_extrude(3) polygon([[-r*q[1]*0.44, 0], [r*q[1]*0.44, 0], [r*q[1]*0.3, -streamer*q[2]*0.4], [i%2 ? 9 : -7, -streamer*q[2]*(i%2 ? 1 : 0.8)], [-r*q[1]*0.34, -streamer*q[2]*0.36]]);
}
piece("back board", "cardboard", "#8f6b45") translate([-x0 - r*0.6, yb, z0 + high*0.06]) cube([2*x0 + r*1.2, board, high*0.88]);
piece("middle box", "cardboard", blue) translate([0, 0, z0 + high*0.5]) difference() { intersection() { cube([2*x0, r*1.5, high*0.5], center = true); translate([0, 0, 0]) cube([2*x0, 400, 400], center = true); } for (s = [-1, 1]) translate([s*x0, 0, -300]) cylinder(r = r + 1, h = 600); cube([2*x0 + 9, r*1.5 - 2*card, high*0.5 - 2*card], center = true); }
translate([0, -r*0.75, z0 + high*0.6]) rotate([90, 0, 0]) { piece("dial", "card", "#fffaf0") cylinder(r = 7 + x0*0.18, h = 1); piece("needle", "card", red) translate([0, 0, 1]) rotate(-40) translate([-1.5, -2, 0]) cube([3, x0*0.2, 1]); }
for (i = [0, 1]) piece("bottle cap", "bought", i ? yellow : "#37b36b") translate([0, -r*0.75, z0 + high*0.42 - i*36]) rotate([90, 0, 0]) cylinder(d1 = 28, d2 = 24, h = 9);
/* The straps go over the shoulders and come back under the arms. */
for (s = [-1, 1]) piece("shoulder strap", "canvas", dark) translate([s*x0*0.86, yb + board, z0 + high*0.5]) rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { hull() { translate([0, -high*0.36]) square([1, high*0.72]); translate([back*0.5, high*0.12]) circle(r = high*0.27); translate([back - 44, -high*0.1]) circle(r = 44); } hull() { translate([-1, -high*0.36 + 3]) square([2, high*0.72 - 6]); translate([back*0.5, high*0.12]) circle(r = high*0.27 - 3); translate([back - 44, -high*0.1]) circle(r = 41); } }
for (s = [-1, 1]) piece("strap slider", "bought", "#c9ced4") translate([s*x0*0.86, yb + board + back - 1.5, z0 + high*0.4]) difference() { cube([strap + 14, 12, 32], center = true); cube([strap + 1, 4, 40], center = true); }
