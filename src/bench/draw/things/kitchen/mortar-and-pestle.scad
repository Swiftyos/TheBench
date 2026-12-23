// Mortar and pestle
// also: pestle and mortar, spice grinder, herb crusher, guacamole bowl
// A heavy bowl and a club with a round end, both of thick fired clay. You crush spices between the two.
place("desk");
across = 150;     // how wide the bowl is
height = 110;     // how high the bowl is
wall = 17;        // how thick the clay is
pestle = 185;     // how long the pestle is
club = 42;        // how thick the round end is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = across/2; q = R - wall; floor_ = height*0.3; c = club/2; lean = 34;
piece("mortar", "clay", "#8d949b") rotate_extrude() difference() {
  polygon(concat([[0, 0]], curve([[R*0.7, 0], [R*0.72, 6], [R*0.6, height*0.16], [R*0.72, height*0.3], [R*0.95, height*0.6], [R, height - 6], [R - 4, height]]), [[0, height]]));
  translate([0, height]) scale([q, height - floor_]) circle(r = 1);
}
translate([-q*0.42, 0, floor_ + c + 5]) rotate([0, lean, 0]) piece("pestle", "clay", "#c3c8cc") translate([0, 0, -c]) rotate_extrude() polygon(curve([[0, 0], [c*0.7, c*0.28], [c, c*0.95], [c*0.8, c*1.9], [c*0.48, pestle*0.42], [c*0.5, pestle*0.7], [c*0.66, pestle*0.9], [c*0.5, pestle*0.98], [0, pestle]]));
