// Candelabra
// also: candelabrum, branched candlestick, five arm candle holder
// A turned foot and column with curved brass arms, each with a cup for a candle and a pan that catches the wax. One more candle stands in the middle.
place("desk");
arms = 4;         // how many arms there are
reach = 135;      // how long the arms are
height = 270;     // how high the column is
candle = 22;      // how wide the candles are
tall = 150;       // how high the candles are
foot = 170;       // how wide the foot is
rod = 10;         // how thick the arms are
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
module cord(p, d) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = d); translate(p[i + 1]) sphere(d = d); }
H = height; c = candle/2; F = foot/2; up = H*0.74; gold = "#e0b23c";
module lit() {
  piece("brass candle cup", "bought", gold) rotate_extrude() polygon([[0, 0], [8, 0], [c + 16, 5], [c + 19, 11], [c + 16, 11], [c + 6, 8], [c + 4, 26], [c + 7, 30], [c + 0.3, 30], [c + 0.3, 10], [0, 10]]);
  piece("candle", "wax", "#f7f0dc") translate([0, 0, 10]) rotate_extrude() polygon([[0, 0], [c, 0], [c*0.86, tall - 10], [c*0.6, tall - 3], [0, tall]]);
  piece("wick", "bought", "#26282c") translate([0, 0, 8 + tall]) cylinder(d = 2.5, h = 14);
}
piece("column and foot", "hardwood", "#4a2a18") rotate_extrude() polygon(concat([[0, 0]], curve([[F, 0], [F, 8], [F*0.86, 14], [F*0.55, 24], [F*0.24, 44], [F*0.17, 62], [F*0.27, 74], [F*0.16, 88], [F*0.13, H*0.45]], 4), [[F*0.3, H*0.47], [F*0.3, H*0.6], [F*0.13, H*0.62], [F*0.13, H*0.86], [F*0.24, H*0.93], [F*0.2, H], [0, H]]));
translate([0, 0, H]) lit();
for (i = [0 : arms - 1]) rotate(45 + i*360/arms) {
  piece("brass arm", "bought", gold) cord(curve([[F*0.28, 0, H*0.54], [reach*0.5, 0, H*0.4], [reach*0.9, 0, H*0.44], [reach, 0, up - rod/2]]), rod);
  translate([reach, 0, up]) lit();
}
