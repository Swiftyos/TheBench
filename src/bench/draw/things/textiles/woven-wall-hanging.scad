// Woven wall hanging
// also: weaving, wall weaving, tapestry, boho wall hanging, yarn wall hanging
// Thick yarn woven in bands of different colours and patterns, hung from a wooden rod, with a long fringe cut to a point.
place("wall");
width = 380;      // how wide the weaving is
woven = 330;      // how high the woven part is
fringe = 210;     // how long the fringe is in the middle
rod = 25;         // how thick the rod is
tufts = 15;       // how many tufts of fringe there are
cord = 180;       // how high the cord rises above the rod
thick = 8;        // how thick the weaving is
w = width; h = woven; zf = fringe + 8; top = zf + h; cream = "#f3e8d2"; rust = "#c8623c"; teal = "#2f7f86"; mustard = "#e0a63a"; pink = "#e8a598";
module flat(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
module slab(a, b) translate([-w/2, zf + a*h]) square([w, (b - a)*h]);
module zigzag(z, m, a, t) { p = w/m; polygon(concat([for (i = [0 : 2*m]) [-w/2 + i*p/2, z + (i%2 ? a : 0)]], [for (i = [2*m : -1 : 0]) [-w/2 + i*p/2, z + t + (i%2 ? a : 0)]])); }
piece("rod", "wood", "#b98a55") translate([0, -rod/2, top + rod/2]) rotate([0, 90, 0]) cylinder(d = rod, h = w + 90, center = true);
/* The bands from the top down. The loops over the rod hold it all up. */
piece("top band", "wool", cream) { flat(-rod/2 + thick/2, thick) slab(0.8, 1); translate([0, -rod/2, top + rod/2]) rotate([0, 90, 0]) for (i = [-4 : 4]) translate([0, 0, i*w/9.6]) difference() { hull() { cylinder(d = rod + 6, h = w/19, center = true); translate([rod/2 + 2, 0, 0]) cube([4, thick, w/19], center = true); } cylinder(d = rod, h = w, center = true); } }
piece("rust band", "wool", rust) flat(-rod/2 + thick/2, thick) difference() { slab(0.62, 0.8); zigzag(zf + h*0.66, 7, h*0.06, h*0.04); }
piece("zigzag", "wool", cream) flat(-rod/2 + thick/2, thick + 1) intersection() { slab(0.62, 0.8); zigzag(zf + h*0.66, 7, h*0.06, h*0.04); }
piece("teal band", "wool", teal) flat(-rod/2 + thick/2, thick) slab(0.36, 0.62);
for (i = [0 : 4]) piece("diamond", "wool", i%2 ? mustard : pink) flat(-rod/2 - thick/2, 2.5) translate([(i - 2)*w*0.19, zf + h*0.49]) polygon([[0, -h*0.095], [w*0.075, 0], [0, h*0.095], [-w*0.075, 0]]);
piece("cream band", "wool", cream) flat(-rod/2 + thick/2, thick) slab(0.12, 0.36);
/* Fat loops of unspun wool stand out from the cream band. */
for (j = [0, 1], i = [0 : 8]) piece("wool loop", "yarn", j ? mustard : cream) translate([(i - 4 + (j ? 0.5 : 0) - (j && i == 8 ? 0 : 0))*w*(j ? 0.1 : 0.106), -rod/2 - thick/2 - 9, zf + h*(j ? 0.3 : 0.19)]) scale([0.7, 0.62, 1]) sphere(d = 38*h/330);
piece("bottom band", "wool", rust) flat(-rod/2 + thick/2, thick) slab(0, 0.12);
p = w/tufts; for (i = [0 : tufts - 1]) { x = (i + 0.5)*p - w/2; long = fringe*(0.45 + 0.55*(1 - abs(2*x/w)));
  piece("tuft", "yarn", [cream, rust, cream, teal, mustard][i%5]) translate([x, -rod/2, zf]) hull() { translate([0, 0, -1]) cube([p*0.5, thick, 2], center = true); translate([0, 0, -16]) cylinder(d = p*0.62, h = 4); translate([0, 0, -long]) cylinder(d1 = p*0.9, d2 = p*0.8, h = 8); } }
piece("cord", "rope", cream) translate([0, -rod/2, top + rod/2]) for (s = [-1, 1]) { hull() { translate([s*(w/2 + 22), 0, rod/2]) sphere(d = 6); translate([0, 0, cord]) sphere(d = 6); } translate([s*(w/2 + 22), 0, 0]) rotate([0, 90, 0]) difference() { cylinder(d = rod + 10, h = 9, center = true); cylinder(d = rod, h = 20, center = true); } }
