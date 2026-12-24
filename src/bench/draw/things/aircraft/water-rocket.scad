// Water rocket
// also: bottle rocket, pop bottle rocket, soda bottle rocket, pump rocket
// A drinks bottle a third full of water, upside down on a pipe. A bicycle pump squeezes air into it. Pull the string, the ring slides down, and the water shoots out and throws the rocket up.
place("outside");
across = 92;      // how wide the bottle is
length = 300;     // how long the bottle is
nose = 130;       // how long the nose is
fins = 3;         // how many fins there are
reach = 90;       // how far the fins stick out
base = 360;       // how wide the stand is
water = 90;       // how high the water is in the bottle
r = across/2; z0 = 118; neck = 14;
module skin(o) rotate_extrude() polygon([[0, o > 0 ? -1 : 0], [neck - o, o > 0 ? -1 : 0], [neck - o, 26], [neck + 4 - o, 40], [r*0.8 - o, 70], [r - o, 100], [r - o, length - 18 - o], [r - 12 - o, length - o], [0, length - o]]);
piece("bottle", "bought", "#9fd8ea") translate([0, 0, z0]) difference() { skin(0); skin(1.6); }
piece("water", "water", "#3a8fd0") translate([0, 0, z0 + 27]) intersection() { translate([0, 0, -27]) skin(1.7); difference() { cylinder(r = r, h = water); translate([0, 0, -1]) cylinder(d = 21, h = water + 2); } }
piece("nose skirt", "card", "#e0342b") translate([0, 0, z0 + length - 70]) difference() { cylinder(r = r + 1.2, h = 74); translate([0, 0, -1]) cylinder(r = r, h = 80); }
piece("nose cone", "paper and paste", "#f2c230") translate([0, 0, z0 + length + 4]) difference() { cylinder(r1 = r + 1.2, r2 = 9, h = nose); translate([0, 0, -0.1]) cylinder(r1 = r, r2 = 7, h = nose - 2); }
piece("nose ball", "foam", "#e0342b") translate([0, 0, z0 + length + 4 + nose]) sphere(d = 26);
for (i = [0 : fins - 1]) rotate(30 + i*360/fins) piece("fin", "cardboard", "#e0342b") translate([r, 0, z0]) rotate([90, 0, 0]) linear_extrude(7, center = true) polygon([[0, 100], [0, 210], [reach, 60], [reach, -34], [reach*0.7, -34], [reach*0.3, 40]]);
piece("base", "plywood", "#d8b27a") translate([0, 0, 9]) linear_extrude(18, center = true) offset(20) square(base - 40, center = true);
piece("launch pipe", "PVC pipe", "#e9e6df") translate([0, 0, 18]) difference() { cylinder(d = 21, h = z0 + water + 40); translate([0, 0, -1]) cylinder(d = 17, h = length*2); }
piece("pipe foot", "printed plastic", "#2f343b") translate([0, 0, 18]) difference() { union() { cylinder(d = 92, h = 5); cylinder(d = 44, h = 44); translate([0, 34, 20]) rotate([90, 0, 0]) cylinder(d = 24, h = 26, center = true); } cylinder(d = 21, h = 200, center = true); translate([0, 34, 20]) rotate([90, 0, 0]) cylinder(d = 12, h = 60, center = true); }
piece("air hose", "bought", "#26282c") { translate([0, 40, 38]) rotate([-90, 0, 0]) cylinder(d = 12, h = 60); for (i = [0 : 5]) hull() for (k = [i, i + 1]) translate([k*k*3.4, 100 + k*20, 38 - k*k*0.87]) sphere(d = 12); }
piece("catch", "bought", "#f7f5ef") translate([0, 0, 62]) difference() { union() { cylinder(d = 31, h = 48); translate([0, 0, 48]) cylinder(d1 = 31, d2 = 38, h = 12); } translate([0, 0, -1]) cylinder(d = 21, h = 100); translate([0, 0, 56]) cylinder(d = 28.2, h = 30); }
slides([0, 0, -1], by = 34) { piece("locking ring", "printed plastic", "#ff7a1f") translate([0, 0, 76]) difference() { cylinder(d = 40, h = 40); translate([0, 0, -1]) cylinder(d1 = 31.6, d2 = 38, h = 43); } piece("ring ear", "printed plastic", "#ff7a1f") translate([0, -26, 82]) difference() { cube([10, 14, 10], center = true); rotate([0, 90, 0]) cylinder(d = 5, h = 20, center = true); } }
piece("pull string", "rope", "#e0342b") for (q = [[[0, -31, 82], [0, -base*0.42, 20]], [[0, -base*0.42, 20], [0, -base*0.78, 2]]]) hull() for (p = q) translate(p) sphere(d = 4);
