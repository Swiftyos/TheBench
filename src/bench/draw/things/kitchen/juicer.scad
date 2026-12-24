// Citrus juicer
// also: juicer, lemon squeezer, orange squeezer, citrus reamer
// Push half a lemon down on the ribbed cone and twist. The juice runs through the slots into the jug below, and the pips stay behind.
place("desk");
across = 130;     // how wide it is
cone = 62;        // how wide the ribbed cone is
high = 52;        // how high the ribbed cone is
ribs = 10;        // how many ribs there are
jug = 75;         // how high the jug is
wall = 5;         // how thick the clay is
R = across/2; w = wall; c = cone/2;
piece("jug", "clay", "#f4f1e8") {
  difference() { union() { rotate_extrude() polygon([[0, 0], [R*0.7, 0], [R*0.74, 4], [R*0.9, jug*0.4], [R*0.86, jug], [0, jug]]); translate([0, 0, jug - 30]) hull() { cylinder(r = R*0.6, h = 1); translate([0, 0, 29]) cylinder(r = R*0.8, h = 1); translate([-R - 6, 0, 29]) cylinder(d = 12, h = 1); } }
    rotate_extrude() polygon([[0, w], [R*0.7 - w, w], [R*0.9 - w, jug*0.4], [R*0.86 - w, jug + 1], [0, jug + 1]]); translate([0, 0, jug - 28]) hull() { cylinder(r = R*0.6 - w, h = 1); translate([0, 0, 29]) cylinder(r = R*0.8 - w, h = 1); translate([-R - 4, 0, 29]) cylinder(d = 7, h = 1); } }
  difference() { translate([R*0.86, 0, jug*0.52]) rotate([90, 0, 0]) rotate_extrude() translate([jug*0.3, 0]) circle(d = 11); cylinder(r = R*0.86, h = jug); }
}
piece("squeezer", "clay", "#f2c230") translate([0, 0, jug]) {
  difference() { rotate_extrude() polygon([[0, -8], [R*0.86 - w - 1, -8], [R*0.86 - w - 1, 0], [R*0.9, 0], [R, 24], [R - 2, 27], [R - 6, 25], [R*0.86 - 5, 3], [c + 2, -2], [0, -2]]); for (i = [0 : ribs - 1]) rotate(i*360/ribs) hull() for (q = [c + 6, R*0.86 - w - 8]) translate([q, 0, -9]) cylinder(d = 5, h = 14); }
  translate([0, 0, -2]) linear_extrude(high, scale = 0.12) polygon([for (i = [0 : 2*ribs - 1]) (i % 2 == 0 ? c : c*0.74)*[cos(i*180/ribs), sin(i*180/ribs)]]);
}
