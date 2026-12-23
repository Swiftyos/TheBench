// Candle
// also: pillar candle, wax candle, beeswax candle, church candle
// A thick candle poured in a mould, with a cotton wick down the middle. Wax has run down its side into the clay dish it stands on.
place("desk");
across = 72;      // how wide the candle is
height = 150;     // how high the candle is
drips = 8;        // how many drips there are
drip = 11;        // how thick the drips are
dish = 150;       // how wide the dish is
R = across/2; H = height; D = dish/2; long = rands(0.18, 0.72, drips, 4); turn = rands(-14, 14, drips, 9);
piece("dish", "clay", "#2f8c8c") rotate_extrude() { polygon([[0, 0], [D*0.66, 0], [D*0.7, 4], [D - 2, 17], [D - 7, 18], [D*0.64, 7], [0, 7]]); translate([D - 4, 17]) circle(d = 7); }
translate([0, 0, 7]) {
  piece("candle", "wax", "#f7ecc9") { rotate_extrude() polygon([[0, 0], [R, 0], [R, H - 9], [R - 2, H - 2], [R - 6, H], [R - 11, H - 5], [R*0.4, H - 14], [0, H - 16]]);
    for (i = [0 : drips - 1]) rotate(i*360/drips + turn[i]) translate([R - drip*0.12, 0, 0]) hull() { translate([-2, 0, H - drip*0.75]) sphere(d = drip*0.8); translate([0, 0, H*(1 - long[i])]) sphere(d = drip*1.15); } }
  piece("wick", "bought", "#26282c") translate([0, 0, H - 17]) cylinder(d = 3, h = 26);
}
