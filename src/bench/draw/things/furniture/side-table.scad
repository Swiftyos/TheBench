// Side table
// also: end table, lamp table, occasional table, round table, sofa side table
// A small round table for a lamp or a cup. Three legs splay out from under the top and hold a little shelf between them.
place("floor");
across = 460;     // how wide the top is
height = 560;     // how high the top is
top = 22;         // how thick the top is
leg = 30;         // how thick the legs are at the top
splay = 85;       // how far the feet stand out
shelf = 210;      // how high the shelf is off the floor
legs = 3;         // how many legs there are
holds(12, "a lamp and a cup", "top");
under = height - top; r = across/2 - leg*1.5; at = r + splay*(1 - shelf/under);
piece("top", "wood", "#f2ede2") translate([0, 0, under]) rotate_extrude() polygon([[0, 0], [across/2 - 5, 0], [across/2, 6], [across/2, top - 4], [across/2 - 4, top], [0, top]]);
piece("leg plate", "plywood", "#d8b27a") translate([0, 0, under - 18]) cylinder(d = 2*r + leg*1.7, h = 18);
for (i = [0 : legs - 1]) piece("leg", "hardwood", "#c08648") rotate(i*360/legs + 90) hull() { translate([r, 0, under - 1]) cylinder(d = leg, h = 1); translate([r + splay, 0, 0]) cylinder(d = leg*0.62, h = 1); }
piece("shelf", "wood", "#e07a5f") translate([0, 0, shelf - 9]) cylinder(r = at, h = 18);
