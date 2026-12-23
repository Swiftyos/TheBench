// Floor lamp
// also: tripod lamp, standing lamp, standard lamp, tripod floor lamp
// Three wooden legs lean together under a round block, and a big drum shade sits on top. The cable drops down the middle to a switch you press with your foot.
place("floor");
height = 1500;       // how high the lamp is
shade = 440;         // how wide the shade is
shade_height = 260;  // how high the shade is
spread = 600;        // how far apart the feet are
leg = 30;            // how thick the legs are
block = 140;         // how wide the round block is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
module cord(p, d) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = d); translate(p[i + 1]) sphere(d = d); }
low = height - shade_height; under = low - 95; out = spread*0.577; tilt = atan((out - block*0.27)/under); hold = low + 60; ring = hold + 27;
for (a = [30, 150, 270]) piece("leg", "hardwood", "#a8703a") rotate(a) translate([out, 0, leg/2*sin(tilt)]) rotate([0, -tilt, 0]) cylinder(d = leg, h = (under + 24)/cos(tilt));
piece("round block", "hardwood", "#7a4a26") translate([0, 0, under]) rotate_extrude() polygon([[0, 0], [block/2 - 4, 0], [block/2, 4], [block/2, 30], [block/2 - 6, 40], [0, 40]]);
piece("brass stem", "bought", "#d9a62e") translate([0, 0, under + 40]) { cylinder(d = 60, h = 5); cylinder(d = 18, h = hold - under - 40); }
piece("bulb holder", "bought", "#2b2e33") translate([0, 0, hold]) cylinder(d = 38, h = 30);
piece("light bulb", "bought", "#fff2cc") translate([0, 0, hold + 30]) { cylinder(d1 = 26, d2 = 46, h = 28); translate([0, 0, 42]) sphere(d = 66); }
piece("shade ring", "bought", "#c3c7cb") translate([0, 0, ring]) { rotate_extrude() translate([21, 0]) circle(d = 4); for (a = [30, 150, 270]) rotate(a) translate([20, 0, 0]) rotate([0, 90, 0]) cylinder(d = 5, h = shade/2 - 22); }
piece("shade", "cloth", "#f3e6cb") translate([0, 0, low]) difference() { cylinder(d = shade, h = shade_height); translate([0, 0, -1]) cylinder(d = shade - 4, h = shade_height + 2); }
piece("cable", "bought", "#d5472f") cord(curve([[0, 0, under], [0, 0, 140], [0, 24, 34], [0, 100, 4], [0, spread*0.36, 4]]), 7);
piece("foot switch", "bought", "#2b2e33") translate([0, spread*0.36 + 30, 0]) rotate_extrude() polygon([[0, 0], [32, 0], [32, 10], [24, 22], [0, 24]]);
