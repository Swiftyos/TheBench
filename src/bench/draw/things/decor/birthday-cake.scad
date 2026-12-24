// Birthday cake
// also: play cake, pretend cake, show cake, party cake, foam cake
// A cake for a party table, a shop window or a play kitchen. It's foam covered with thick "icing" of filler, so it never goes stale, and the lights are LEDs.
place("desk");
across = 230;     // how wide the bottom layer is
layer = 78;       // how high the layers are
layers = 2;       // how many layers there are
candles = 7;      // how many candles there are
plate = 320;      // how wide the plate is
candle = 62;      // how high the candles are
R = across/2; n = layers; h = layer; pinks = ["#ff9dbb", "#fff0d2", "#9fdcd0"]; tops = ["#7a3a1e", "#ff9dbb", "#fff0d2"]; c = ["#2f8fe0", "#ffcf2e", "#e4252e", "#2fae54"];
function wide(i) = R*(1 - 0.36*i);
piece("plate", "clay", "#ffffff") rotate_extrude() polygon([[0, 0], [plate*0.34, 0], [plate*0.36, 5], [plate/2, 12], [plate/2, 15], [plate*0.35, 9], [0, 9]]);
translate([0, 0, 9]) for (i = [0 : n - 1]) translate([0, 0, i*h]) { r = wide(i); drops = round(r*0.17);
  piece("cake", "foam", pinks[i % 3]) rotate_extrude() polygon([[0, 0], [r, 0], [r, h - 6], [r - 6, h], [0, h]]);
  piece("icing", "plaster", tops[i % 3]) { difference() { rotate_extrude() polygon([[0, h], [r - 5, h], [r, h - 5], [r + 4, h - 5], [r - 2, h + 5], [0, h + 5]]); if (i < n - 1) translate([0, 0, h - 1]) cylinder(r = wide(i + 1), h = 9); }
    for (k = [0 : drops - 1]) rotate(k*360/drops) translate([r, 0, 0]) intersection() { translate([0, 0, h - 5]) hull() { sphere(d = 13, $fn = 12); translate([0, 0, -10 - 11*((k*3) % 4)/2]) sphere(d = 11, $fn = 12); } translate([0, -20, 0]) cube([20, 40, h]); } }
  for (k = [0 : round(r/7) - 1]) rotate(k*360/round(r/7)) piece("bead of icing", "plaster", i == 0 ? "#ffffff" : "#ffcf2e") translate([r + 6, 0, (i == 0 ? 6 : 5 + 5)]) sphere(d = i == 0 ? 15 : 11, $fn = 14);
}
r = wide(n - 1); z = 9 + n*h + 5;
for (k = [0 : candles - 1]) rotate(k*360/candles + 13) translate([r*0.66, 0, z]) { for (j = [0 : 3]) piece("LED stick", "bought", j % 2 == 0 ? c[k % 4] : "#ffffff") translate([0, 0, j*candle/4]) cylinder(d = 9, h = candle/4); piece("LED", "bought", "#ffb01f") translate([0, 0, candle]) rotate_extrude() polygon([[0, 0], [3, 0], [6, 7], [4.4, 14], [0, 24]]); }
for (i = [0 : 2]) rotate(i*120) translate([r*0.17, 0, z]) piece("strawberry", "foam", "#e4252e") rotate_extrude() polygon([[0, 0], [9, 0], [12, 9], [9, 20], [3, 28], [0, 29]]);
