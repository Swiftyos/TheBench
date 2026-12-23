// Jar lamp
// also: mason jar light, fairy lights in a jar, firefly jar, jar of lights
// A glass jar with a string of tiny lights coiled up inside. The batteries hang under the lid, and the switch is on top.
place("desk");
across = 100;     // how wide the jar is
height = 170;     // how high the jar is
neck = 78;        // how wide the neck is
turns_ = 5;       // how many turns of lights there are
wall = 3;         // how thick the glass is
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = across/2; body = height - 40;
function at(i) = [(R*0.62 + 5*sin(i*77))*cos(i*24), (R*0.62 + 5*sin(i*77))*sin(i*24), 10 + (body - 24)*i/(turns_*15)];
module jar(up) polygon(concat([[-20, 0], [R - 8, 0]], curve([[R - 2, 4], [R, 12], [R, body - 14], [R - 4, body], [neck/2 + 2, height - 26], [neck/2, height - 18]]), [[neck/2, height + up], [-20, height + up]]));
piece("glass jar", "bought", "#ffdf9a") rotate_extrude() difference() { jar(0); offset(-wall) jar(wall + 1); }
piece("LED fairy lights", "bought", "#ff9a00") { for (i = [0 : turns_*15 - 1]) hull() { translate(at(i)) sphere(d = 1.6); translate(at(i + 1)) sphere(d = 1.6); } for (i = [0 : 3 : turns_*15]) translate(at(i)) sphere(d = 11); hull() { translate(at(turns_*15)) sphere(d = 1.6); translate([0, 0, height - 62]) sphere(d = 1.6); } }
piece("battery box", "bought", "#26282c") translate([0, 0, height - 31]) cube([31, 16, 62], center = true);
piece("metal lid", "bought", "#d9a62e") translate([0, 0, height]) difference() { translate([0, 0, -14]) cylinder(d = neck + 6, h = 17); translate([0, 0, -15]) cylinder(d = neck + 0.2, h = 15); }
piece("switch", "bought", "#e4572e") translate([0, 0, height + 3]) cylinder(d = 16, h = 7);
piece("string round the neck", "rope", "#c9a56b") for (i = [0 : 2]) translate([0, 0, height - 17 - i*3.2]) rotate_extrude() translate([neck/2 + 1.6 + (i > 1 ? 1 : 0), 0]) circle(d = 3.6);
