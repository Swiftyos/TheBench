// Chandelier
// also: ceiling light, candle chandelier, crystal chandelier, hanging candle lamp
// Curved brass arms round a turned wooden column. Each one carries an LED candle bulb in a white sleeve, and glass drops hang below to catch the light.
place("hung");
arms = 6;         // how many arms there are
reach = 230;      // how long the arms are
height = 260;     // how high the column is
chain = 6;        // how many chain links there are
rod = 10;         // how thick the arms are
sleeve = 80;      // how high each white sleeve is
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
module cord(p, d) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = d); translate(p[i + 1]) sphere(d = d); }
H = height; up = H*0.3; gold = "#e0b23c"; link = 34;
module drop(d) piece("glass drop", "bought", "#dff1f7") translate([0, 0, -d*2.1]) rotate_extrude($fn = 8) polygon([[0, 0], [d*0.42, d*0.35], [d*0.5, d*0.75], [d*0.12, d*2], [0, d*2.1]]);
piece("column", "hardwood", "#5b3216") rotate_extrude() polygon(concat([[0, 0]], curve([[14, 0], [30, 12], [34, 34], [22, 56], [30, 70], [30, 88], [16, 104], [14, H*0.55], [24, H*0.72], [30, H*0.8], [16, H*0.93], [12, H]], 4), [[0, H]]));
translate([0, 0, 1]) drop(34);
for (i = [0 : arms - 1]) rotate(20 + i*360/arms) {
  piece("brass arm", "bought", gold) cord(curve([[28, 0, 79], [reach*0.35, 0, 30], [reach*0.75, 0, 18], [reach, 0, up - rod/2]]), rod);
  translate([reach, 0, up]) {
    piece("brass pan", "bought", gold) rotate_extrude() polygon([[0, 0], [8, 0], [30, 6], [34, 13], [31, 13], [27, 9], [0, 6]]);
    piece("white sleeve", "printed plastic", "#fbf6e8") translate([0, 0, 6]) cylinder(d = 26, h = sleeve);
    piece("LED candle bulb", "bought", "#ffe7a3") translate([0, 0, 6 + sleeve]) rotate_extrude() polygon([[0, 0], [9, 0], [10, 6], [16, 18], [15, 30], [8, 46], [2, 58], [0, 60]]);
    rotate(180) for (s = [-1, 1]) translate([0, s*26, 4.5]) drop(15);
  }
}
translate([0, 0, H - 4]) { for (k = [0 : chain - 1]) piece("chain link", "bought", gold) translate([0, 0, link/2 + k*(link - 9)]) rotate(k*90) rotate([90, 0, 0]) rotate_extrude() translate([link/2 - 2.5, 0]) circle(d = 5);
  piece("ceiling cup", "bought", gold) translate([0, 0, chain*(link - 9) + 5]) rotate_extrude() polygon([[0, 0], [8, 0], [14, 6], [48, 16], [58, 34], [0, 34]]); }
