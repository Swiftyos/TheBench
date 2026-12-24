// Plant pot
// also: flower pot, terracotta pot, clay pot, house plant pot, cactus pot
// A clay pot with a thick rim and a hole in the bottom, on a saucer that catches the water.
place("desk");
across = 200;     // how wide it is across the top
height = 180;     // how high it is
wall = 9;         // how thick the wall is
rim = 38;         // how high the rim is
taper = 0.68;     // how wide the bottom is against the top
saucer = 24;      // how high the saucer is
r = across/2; f = r*taper; up = 6;
module leaf(l, w, lean, a) rotate(a) rotate([lean, 0, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) polygon([[-w*0.18, 0], [w*0.18, 0], [w/2, l*0.45], [0, l], [-w/2, l*0.45]]);
piece("saucer", "clay", "#b5542f") rotate_extrude() polygon([[0, 0], [f + 14, 0], [f + 26, saucer], [f + 19, saucer], [f + 9, up], [0, up]]);
piece("pot", "clay", "#cc6b3f") translate([0, 0, up]) rotate_extrude() polygon([[10, 0], [f, 0], [f + (r - 7 - f)*(height - rim)/height, height - rim], [r - 2, height - rim], [r, height - rim + 5], [r, height - 3], [r - 3, height], [r - wall, height], [f - wall, wall + 2], [10, wall + 2]]);
piece("soil", "soil", "#4a3626") translate([0, 0, up + wall + 2]) cylinder(r1 = f - wall, r2 = f - wall + (r - f)*(height - 34 - wall)/height, h = height - 34 - wall);
piece("house plant", "bought", "#3f8f4f") translate([0, 0, up + height - 26]) { translate([0, 0, -40]) cylinder(d = 34, h = 44, $fn = 6); for (i = [0 : 6]) leaf(height*(1.15 + 0.14*(i % 3)), across*0.26, 12 + 10*(i % 2), i*51); leaf(height*1.6, across*0.24, 2, 20); }
