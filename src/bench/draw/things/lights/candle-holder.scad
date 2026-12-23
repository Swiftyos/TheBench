// Candle holder
// also: candlestick, chamberstick, taper holder, bedtime candle holder
// A clay dish with a socket in the middle for one tall candle, and a loop at the side for your finger. The dish catches the wax that runs down.
place("desk");
dish = 150;       // how wide the dish is
rim = 24;         // how high the rim is
candle = 22;      // how wide the candle is
tall = 170;       // how high the candle is
loop = 48;        // how big the finger loop is
R = dish/2; c = candle/2;
piece("candle holder", "clay", "#2f6fb0") {
  rotate_extrude() { polygon([[0, 0], [R*0.62, 0], [R*0.65, 4], [R, rim - 4], [R - 5, rim], [R*0.6, 8], [c + 12, 8], [c + 7, 14], [c + 6, 30], [c + 10, 38], [c + 9, 43], [c + 0.3, 43], [c + 0.3, 14], [0, 14]]); translate([R - 2, rim - 2]) circle(d = 7); }
  translate([R + loop*0.36, 0, rim - 2]) rotate([90, 0, 0]) rotate_extrude() translate([loop/2 - 5, 0]) scale([0.8, 1.4]) circle(d = 10);
}
piece("candle", "wax", "#f7f0dc") translate([0, 0, 14]) rotate_extrude() polygon([[0, 0], [c, 0], [c*0.86, tall - 10], [c*0.6, tall - 3], [0, tall]]);
piece("wick", "bought", "#26282c") translate([0, 0, 12 + tall]) cylinder(d = 2.5, h = 14);
