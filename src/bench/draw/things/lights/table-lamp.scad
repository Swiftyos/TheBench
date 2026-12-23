// Table lamp
// also: bedside lamp, side table lamp, lamp with a shade, living room lamp
// A pot-bellied clay body holds a bulb under a cloth shade. A wire ring on the bulb holder carries the shade, and a USB socket in the foot feeds it.
place("desk");
height = 480;        // how high the lamp is
body = 180;          // how wide the body is
shade = 320;         // how wide the shade is at the bottom
shade_height = 200;  // how high the shade is
foot = 140;          // how wide the foot is
wall = 7;            // how thick the clay is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
low = height - shade_height; tall = low - 30; r = body/2; hold = low + 34; ring = hold + 27;
line = curve([[foot*0.42, 0], [r*0.88, tall*0.16], [r, tall*0.36], [r*0.76, tall*0.64], [r*0.34, tall*0.86], [r*0.28, tall]]);   // the body from its foot up: how far out, how high
module side(up) polygon(concat([[-30, 0]], line, [[r*0.28, tall + up], [-30, tall + up]]));
function inside(z) = shade/2 - 2 - shade*0.17*(z - low)/shade_height;   // how far out the shade is at some height
piece("foot", "hardwood", "#7a4a26") rotate_extrude() polygon([[0, 0], [foot/2 - 3, 0], [foot/2, 3], [foot/2, 12], [foot/2 - 5, 18], [0, 18]]);
piece("body", "clay", "#2a8c82") translate([0, 0, 18]) rotate_extrude() difference() { side(0); offset(-wall) side(wall + 1); }
piece("brass neck", "bought", "#d9a62e") translate([0, 0, 18 + tall]) { cylinder(r = r*0.28, h = 5); cylinder(d = 16, h = hold - 18 - tall); }
piece("bulb holder", "bought", "#2b2e33") translate([0, 0, hold]) cylinder(d = 38, h = 30);
piece("light bulb", "bought", "#fff2cc") translate([0, 0, hold + 30]) { cylinder(d1 = 26, d2 = 44, h = 26); translate([0, 0, 38]) sphere(d = 60); }
piece("shade ring", "bought", "#c3c7cb") translate([0, 0, ring]) { rotate_extrude() translate([21, 0]) circle(d = 4); for (a = [30, 150, 270]) rotate(a) translate([20, 0, 0]) rotate([0, 90, 0]) cylinder(d = 4, h = inside(ring + 2) - 20); }
piece("shade", "cloth", "#f3e6cb") translate([0, 0, low]) difference() { cylinder(d1 = shade, d2 = shade*0.66, h = shade_height); translate([0, 0, -1]) cylinder(d1 = shade - 4 + shade*0.0017, d2 = shade*0.66 - 4 - shade*0.0017, h = shade_height + 2); }
piece("switch", "bought", "#f2efe6") translate([0, -foot/2 + 2, 9]) rotate([90, 0, 0]) cylinder(d = 11, h = 7);
piece("USB socket", "bought", "#b9bdc2") translate([0, foot/2 - 4, 9]) cube([9, 8, 4], center = true);
