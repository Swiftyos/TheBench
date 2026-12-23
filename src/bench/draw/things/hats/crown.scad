// Crown
// also: king crown, queen crown, paper crown, birthday crown, prince crown
// A gold crown to dress up in, with a ball on every point, coloured stones round the band and a soft red cap inside.
place("body");
round = 580;      // how far it is round the head
height = 110;     // how high the points are
points = 8;       // how many points there are
band = 38;        // how high the band is
flare = 1.12;     // how much wider the top is than the bottom
foam = 5;         // how thick the foam is
r = round/2/PI; step = 360/points;
module cone(o) cylinder(r1 = r + o, r2 = r*flare + o, h = height);
piece("crown", "foam", "#e6b422") difference() { cone(0); translate([0, 0, -0.1]) scale([1, 1, 1.01]) cone(-foam);
  for (i = [0 : points - 1]) rotate(i*step) translate([0, 0, 0]) rotate([90, 0, 90]) linear_extrude(r*2) { w = r*flare*tan(step/2); polygon([[0, band + 8], [w*1.02, height + 1], [-w*1.02, height + 1]]); translate([0, band + 12]) circle(r = 9); } }
piece("bottom edge", "foam", "#c9941a") difference() { cylinder(r = r + 5, h = 9); translate([0, 0, -1]) cylinder(r = r, h = 11); }
piece("top edge", "foam", "#c9941a") translate([0, 0, band - 8]) difference() { cylinder(r = r*(1 + (flare - 1)*band/height) + 4, h = 7); translate([0, 0, -1]) cylinder(r1 = r*(1 + (flare - 1)*(band - 9)/height), r2 = r*(1 + (flare - 1)*(band)/height), h = 9); }
for (i = [0 : points - 1]) rotate((i + 0.5)*step) piece("ball", "foam", "#f6d365") translate([r*flare - foam/2, 0, height + 4]) sphere(d = 17);
for (i = [0 : points*2 - 1]) rotate(i*step/2) piece("stone", "bought", ["#d1263c", "#2f7fd0", "#2e9e5b", "#2f7fd0"][i%4]) translate([r*(1 + (flare - 1)*band*0.5/height), 0, 19]) scale([0.45, 1, i%2 ? 0.8 : 1.15]) sphere(d = i%2 ? 11 : 16);
piece("cap", "velvet", "#a3162e") difference() { intersection() { translate([0, 0, 10]) scale([1, 1, 0.82]) sphere(r = r - foam + 3); translate([0, 0, 12]) cone(-foam); translate([0, 0, 14]) cylinder(r = r*2, h = 200); } translate([0, 0, 8]) scale([1, 1, 0.82]) sphere(r = r - foam - 1); }
