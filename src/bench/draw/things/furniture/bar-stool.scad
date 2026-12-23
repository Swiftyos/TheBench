// Bar stool
// also: counter stool, high stool, breakfast bar stool, kitchen stool
// A tall stool for sitting at a bar or a counter, with a padded seat and a metal ring to rest your feet on.
place("floor");
height = 760;     // how high the seat is
across = 350;     // how wide the seat is
leg = 40;         // how thick the legs are
splay = 75;       // how far the feet stand out
ring = 260;       // how high the foot ring is
pad = 45;         // how thick the cushion is
legs = 4;         // how many legs there are
holds(110, "a person", "seat board");
board = 18; under = height - pad - board; r = across/2 - leg*1.2; at = r + splay*(1 - ring/under);
piece("cushion", "leather", "#2f6f8f") translate([0, 0, height - pad]) rotate_extrude() polygon([[0, 0], [across/2 + 2, 0], [across/2 + 8, pad*0.35], [across/2 + 2, pad*0.75], [across/2 - 18, pad*0.98], [0, pad]]);
piece("seat board", "plywood", "#d8b27a") translate([0, 0, under]) cylinder(d = across, h = board);
piece("leg block", "wood", "#8f5a30") translate([0, 0, under - 45]) difference() { cylinder(d = 2*r + leg*1.5, h = 45); translate([0, 0, -1]) cylinder(d = 2*r - leg*2.2, h = 47); }
for (i = [0 : legs - 1]) piece("leg", "hardwood", "#a9713b") rotate(i*360/legs + 45) hull() { translate([r, 0, under - 1]) cylinder(d = leg, h = 1); translate([r + splay, 0, 0]) cylinder(d = leg*0.68, h = 1); }
piece("foot ring", "bought", "#c9a227") translate([0, 0, ring]) rotate_extrude() translate([at - leg*0.42 - 5, 0]) circle(d = 16);
