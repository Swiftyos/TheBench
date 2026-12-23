// Wind chime
// also: wind chimes, wind bells, garden chime, tubular chime
// Metal tubes of different lengths hang in a ring round a wooden disc. The wind catches the sail at the bottom and swings the disc against them.
place("hung");
tubes = 6;        // how many tubes there are
longest = 340;    // how long the longest tube is
step = 24;        // how much shorter each tube is than the last
tube = 20;        // how thick the tubes are
disc = 150;       // how wide the top disc is
sail = 80;        // how wide the sail is
r = disc/2 - 21; top = 0; hang = 45; strike = -hang - longest*0.45; low = -hang - longest - 70;
module line(a, b, d) hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); }
piece("top disc", "hardwood", "#8a4f26") rotate_extrude() polygon([[0, 0], [disc/2 - 3, 0], [disc/2, 3], [disc/2, 13], [disc/2 - 5, 18], [0, 18]]);
for (i = [0 : tubes - 1]) rotate(i*360/tubes + 15) translate([r, 0, 0]) { L = longest - i*step;
  piece("tube", "aluminium", "#c9ced3") translate([0, 0, -hang - L]) difference() { cylinder(d = tube, h = L); translate([0, 0, -1]) cylinder(d = tube - 3, h = L + 2); }
  piece("tube cord", "rope", "#26282c") for (s = [-1, 1]) line([0, 0, -1], [0, s*(tube/2 - 0.8), -hang + 0.8], 2);
}
piece("middle cord", "rope", "#26282c") line([0, 0, 0], [0, 0, low - 2], 2.4);
piece("striker", "hardwood", "#e4572e") translate([0, 0, strike]) rotate_extrude() polygon([[0, 0], [2*r - disc*0.42 - 3, 0], [2*r - disc*0.42, 3], [2*r - disc*0.42, 12], [2*r - disc*0.42 - 3, 15], [0, 15]]);
piece("sail", "plywood", "#2f8fa8") translate([0, 0, low]) rotate([90, 0, 0]) linear_extrude(3, center = true) difference() { hull() { circle(d = 16); translate([0, -sail*1.1]) circle(d = sail); } translate([0, -sail*1.1]) circle(d = sail*0.42); }
piece("ring", "bought", "#c3c7cb") translate([0, 0, 152]) rotate([90, 0, 0]) rotate_extrude() translate([14, 0]) circle(d = 4);
piece("top cord", "rope", "#26282c") for (a = [90, 210, 330]) line([(disc/2 - 12)*cos(a), (disc/2 - 12)*sin(a), 17], [0, 0, 137], 2.4);
