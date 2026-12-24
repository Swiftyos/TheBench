// Bird bath
// also: birdbath, bird water bowl, garden bird bath
// A wide shallow bowl on a pillar, out of reach of cats. The middle is only a few centimetres deep, so small birds can stand and wash.
place("outside");
bowl = 460;       // how wide the bowl is
height = 720;     // how high the bowl is
foot = 330;       // how wide the foot is
water = 38;       // how deep the water is
wall = 30;        // how thick the bowl is
r = bowl/2; k = height - 110; stone = "#c9c1b2";
piece("foot", "concrete", stone) rotate_extrude($fn = 40) polygon([[0, 0], [foot/2, 0], [foot/2, 40], [foot/2 - 18, 58], [foot/2 - 18, 74], [foot*0.3, 96], [0, 96]]);
piece("pillar", "concrete", "#d8d1c3") rotate_extrude($fn = 40) polygon([[0, 96], [foot*0.27, 96], [foot*0.27, 112], [foot*0.19, 150], [foot*0.155, k*0.55], [foot*0.19, k - 40], [foot*0.27, k], [0, k]]);
piece("bowl", "concrete", stone) translate([0, 0, k]) rotate_extrude($fn = 48) polygon([[0, 0], [foot*0.27, 0], [r*0.72, 26], [r, 88], [r, 110], [r - 24, 110], [r - 40, 92], [r*0.62, 92 - water - 14], [0, 92 - water - 18]]);
piece("water", "water", "#8fcbe0") translate([0, 0, k]) rotate_extrude($fn = 48) polygon([[0, 92 - water - 18], [r*0.62, 92 - water - 14], [r - 40 - 7, 86], [0, 86]]);
piece("pebble", "bought", "#9c8f80") translate([-r*0.3, r*0.25, k + 92 - water - 16]) scale([1, 0.8, 0.62]) translate([0, 0, 40]) sphere(d = 100, $fn = 14);
translate([r*0.72, -r*0.58, k + 110]) rotate(-28) { piece("little clay bird", "clay", "#c8452f") { hull() { translate([0, 0, 34]) scale([0.8, 1.15, 0.85]) sphere(d = 62, $fn = 18); translate([0, 34, 42]) scale([0.5, 1, 0.4]) sphere(d = 40, $fn = 12); } hull() { translate([0, 36, 44]) scale([0.6, 1, 0.3]) sphere(d = 34, $fn = 12); translate([0, 82, 60]) cube([26, 8, 6], center = true); } translate([0, -26, 66]) sphere(d = 42, $fn = 16); translate([0, -44, 66]) rotate([90, 0, 0]) cylinder(d1 = 14, d2 = 2, h = 16, $fn = 8); translate([0, 0, 2]) cylinder(d = 40, h = 12, center = true); } }
