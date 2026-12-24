// Paper flower
// also: crepe paper flower, giant paper flower, paper rose, tissue paper flower
// Three rows of paper petals, curled at the tips, glued round a fringed yellow middle. The stem is a wooden stick painted green, with two leaves.
place("hand");
across = 220;     // how wide the flower is
petals = 8;       // how many petals there are in the outer row
stem = 330;       // how long the stem is
wire = 8;         // how thick the stem is
leaf = 130;       // how long the leaves are
middle = 46;      // how wide the yellow middle is
R = across/2;
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
module petal(line, r, wide, t = 1.6) intersection() {   // cut from a bowl whose shape is given by line
  rotate(-42) rotate_extrude(angle = 84) { l = curve(line); polygon(concat(l, [for (i = [len(l) - 1 : -1 : 0]) l[i] + [0, t]])); }
  linear_extrude(400, center = true) hull() { translate([4, 0]) circle(d = 6); translate([r - wide*0.48, 0]) scale([1, 1.05]) circle(d = wide*0.92); translate([r - 3, 0]) circle(d = 4); }
}
module row(n, r, z, turn, tint, line, wide) for (i = [0 : n - 1]) rotate(turn + i*360/n) translate([0, 0, z + (i % 2)*1.7]) piece("petal", "paper", tint) petal(line, r, wide);
rotate([18, 0, 0]) translate([0, 0, stem]) {
  row(petals, R, 0, 0, "#e23b6d", [[0, 0], [R*0.25, 2], [R*0.6, R*0.2], [R*0.85, R*0.24], [R, R*0.12]], R*0.8);
  row(6, R*0.76, 4, 20, "#f0618c", [[0, 0], [R*0.2, 3], [R*0.45, R*0.27], [R*0.64, R*0.42], [R*0.76, R*0.42]], R*0.62);
  row(6, R*0.5, 8, 50, "#f98fb0", [[0, 0], [R*0.18, 4], [R*0.34, R*0.26], [R*0.43, R*0.47], [R*0.5, R*0.56]], R*0.42);
  piece("yellow middle", "foam", "#ffc82e") translate([0, 0, 11]) { cylinder(d1 = middle*0.55, d2 = middle*0.8, h = R*0.2); for (i = [0 : 18]) rotate(i*137.5) translate([middle*0.095*sqrt(i), 0, 0]) cylinder(d = 7, h = R*0.32 - i*0.6, $fn = 8); }
}
rotate([18, 0, 0]) {
  piece("stem", "wood", "#3f8f45") cylinder(d = wire, h = stem);
  piece("green cup", "foam", "#3f8f45") translate([0, 0, stem - 20]) cylinder(d1 = wire + 4, d2 = 36, h = 20);
  for (q = [[0.38, 200, 35], [0.58, 20, 40]]) piece("leaf", "paper", "#55a84f") translate([0, 0, stem*q[0]]) rotate(q[1]) rotate([0, -q[2], 0]) intersection() {
    translate([0, 0, -leaf*1.2]) rotate([0, 90, 0]) translate([0, 0, 1]) difference() { cylinder(r = leaf*1.2 + 1.6, h = leaf + 6); translate([0, 0, -1]) cylinder(r = leaf*1.2, h = leaf + 8); }
    linear_extrude(200, center = true) hull() { translate([4, 0]) circle(d = 6); translate([leaf*0.45, 0]) scale([1.3, 1]) circle(d = leaf*0.34); translate([leaf, 0]) circle(d = 2); }
  }
}
