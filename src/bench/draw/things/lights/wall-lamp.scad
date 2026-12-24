// Wall lamp
// also: sconce, wall light, bedside wall lamp, swan neck lamp
// A bent brass pipe carries a small shade out from a round plate on the wall, so the light falls on your book.
place("wall");
plate = 130;      // how wide the wall plate is
reach = 240;      // how far it comes out from the wall
shade = 180;      // how wide the shade is
shade_height = 110; // how high the shade is
pipe = 12;        // how thick the pipe is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
end = 60; top = end + reach*0.38;
path = curve([[0, -20, 0], [0, -reach*0.28, reach*0.05], [0, -reach*0.45, top*0.66], [0, -reach*0.72, top], [0, -reach*0.96, top*0.82], [0, -reach, end]]);
module bell(o, down) polygon([[-20, -down], [shade/2 - o, -down], [shade/2 - o, 0], [shade*0.44 - o, shade_height*0.22], [shade*0.3 - o, shade_height*0.62], [26 - o, shade_height*0.86], [24 - o, shade_height - o], [-20, shade_height - o]]);
piece("wall plate", "hardwood", "#7a4a26") rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [plate/2, 0], [plate/2, 9], [plate/2 - 9, 20], [0, 20]]);
piece("pipe", "brass", "#d9a62e") { for (i = [0 : len(path) - 2]) hull() { translate(path[i]) sphere(d = pipe); translate(path[i + 1]) sphere(d = pipe); } translate([0, -20, 0]) rotate([90, 0, 0]) cylinder(d = 38, h = 5); }
translate([0, -reach, end - 12 - shade_height]) {
  piece("shade", "printed plastic", "#2a6fa3") rotate_extrude() difference() { bell(0, 0); bell(2.4, 1); }
  piece("brass collar", "bought", "#d9a62e") translate([0, 0, shade_height]) cylinder(d1 = 40, d2 = 18, h = 12);
  piece("bulb holder", "bought", "#2b2e33") translate([0, 0, shade_height - 42]) cylinder(d = 38, h = 40);
  piece("light bulb", "bought", "#fff2cc") translate([0, 0, shade_height - 42]) { translate([0, 0, -22]) cylinder(d1 = 46, d2 = 26, h = 22); translate([0, 0, -44]) sphere(d = 60); }
}
piece("switch", "bought", "#f2efe6") translate([0, -20, -plate*0.3]) rotate([90, 0, 0]) cylinder(d = 14, h = 8);
piece("USB socket", "bought", "#b9bdc2") translate([0, -6, -plate/2 + 4]) cube([9, 4, 8], center = true);
