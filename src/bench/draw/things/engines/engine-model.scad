// Engine model
// also: cutaway engine, four stroke engine model, car engine model, piston engine model, working engine model
// One cylinder of a car engine, cut open so you can see inside. Turn the crank at the back: the piston goes down and up, and the rod turns that into spinning.
place("desk");
bore = 84;        // how wide the cylinder is
stroke = 70;      // how far the piston moves
deep = 90;        // how deep the engine is
wall = 9;         // how thick the walls are
fins = 6;         // how many cooling fins there are
wheel = 170;      // how wide the flywheel is
angle = 50;       // how far the crank is turned, degrees
cr = stroke/2; rod = stroke*1.75; zc = 118; bo = bore/2 + wall; pin = [cr*sin(angle), zc + cr*cos(angle)]; zp = pin[1] + sqrt(rod*rod - pin[0]*pin[0]); z1 = zc + 62; z2 = zc + cr + rod + 34; blue = "#5b7fa6"; dark = "#33373d"; red = "#d5382c"; silver = "#c9ccd0";
piece("base", "wood", "#8a5a33") translate([0, 36, 9]) cube([240, 230, 18], center = true);
piece("crankcase", "printed plastic", blue) translate([0, deep, 0]) rotate([90, 0, 0]) { linear_extrude(deep) difference() { union() { translate([0, zc]) circle(d = stroke + 88); translate([-bo, zc]) square([2*bo, 62]); translate([-80, 18]) square([160, 36]); } translate([0, zc]) circle(d = stroke + 70); translate([-bore/2, zc]) square([bore, 90]); } linear_extrude(wall) difference() { translate([0, zc]) circle(d = stroke + 80); translate([0, zc]) circle(d = 16); } }
module liner(o, h) rotate([0, 0, 180]) rotate_extrude(angle = 180) translate([bore/2, 0]) square([o, h]);
piece("cylinder", "printed plastic", silver) translate([0, 2, z1]) { rotate(180) liner(wall, z2 - z1); for (i = [0 : fins - 1]) translate([0, 0, 10 + i*(z2 - z1 - 16)/fins]) rotate(180) liner(wall + 16, 5); }
piece("cylinder head", "printed plastic", red) translate([0, 0, z2]) rotate([90, 0, 180]) difference() { translate([-bo - 14, 0, 0]) cube([2*bo + 28, 56, deep*0.62]); translate([0, 0, -1]) linear_extrude(29) for (s = [-1, 1]) { translate([s*bore*0.24, 0]) polygon([[-15, -1], [15, -1], [7, 14], [7, 30], [-7, 30], [-7, 14]]); translate([s*bore*0.24, 16]) polygon([[-7, 0], [7, 0], [s > 0 ? bo + 40 : 7, 10], [s > 0 ? bo + 40 : 7, 26], [s < 0 ? -bo - 40 : -7, 26], [s < 0 ? -bo - 40 : -7, 10]]); } }
for (s = [-1, 1]) { piece("valve", "bought", silver) translate([s*bore*0.24, 14, z2]) { cylinder(d1 = 27, d2 = 8, h = 10); cylinder(d = 7, h = 84); } piece("valve spring", "bought", "#ffd23f") translate([s*bore*0.24, 14, z2 + 56]) linear_extrude(22, twist = -360*4) translate([8, 0]) circle(d = 3, $fn = 8); piece("spring cap", "steel", silver) translate([s*bore*0.24, 14, z2 + 78]) cylinder(d = 22, h = 4); }
piece("spark plug", "bought", "#f7f5ef") translate([0, 14, z2 - 6]) { cylinder(d = 5, h = 8); translate([0, 0, 6]) cylinder(d = 12, h = 58); translate([0, 0, 62]) cylinder(d = 20, h = 10); translate([0, 0, 72]) cylinder(d1 = 14, d2 = 10, h = 34); }
turns([0, 0, zc], [0, 1, 0]) translate([0, 0, zc]) rotate([90, 0, 0]) {
  piece("crankshaft", "steel", dark) { translate([0, 0, -deep - 62]) cylinder(d = 15.4, h = 62 + deep - 46 + 0); rotate(90 - angle) translate([0, 0, -48]) linear_extrude(16) union() { hull() { circle(d = 40); translate([cr, 0]) circle(d = 30); } intersection() { circle(d = stroke + 34); translate([-stroke, 0]) square([stroke*1.6, 80], center = true); } } }
  piece("flywheel", "printed plastic", red) translate([0, 0, -deep - 30]) linear_extrude(16) difference() { circle(d = wheel); circle(d = 15.4); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.3, 0]) circle(d = wheel*0.2); }
  piece("crank handle", "wood", "#26282c") translate([wheel*0.42, 0, -deep - 72]) cylinder(d = 18, h = 48);
}
slides([0, 0, -1], by = stroke*0.25) {
  piece("connecting rod", "printed plastic", "#ffd23f") translate([0, 28, 0]) rotate([90, 0, 0]) linear_extrude(12) difference() { union() { hull() { translate(pin) circle(d = 20); translate([0, zp]) circle(d = 14); } translate(pin) circle(d = 42); translate([0, zp]) circle(d = 28); } translate([0, zp]) circle(d = 14); }
  piece("rod pin", "steel", silver) translate([0, 40, 0]) for (p = [[pin[0], pin[1], 20, 24.4], [0, zp, 14, 34]]) translate([p[0], -10, p[1]]) rotate([90, 0, 0]) translate([0, 0, -p[3] + 22]) cylinder(d = p[2], h = p[3]);
  piece("piston", "aluminium", "#8d9298") translate([0, 2, zp]) difference() { intersection() { translate([0, 0, -26]) union() { cylinder(d = bore - 3, h = 56); for (z = [36, 44]) translate([0, 0, z]) cylinder(d = bore - 1, h = 4); } translate([-100, 0, -100]) cube([200, 100, 200]); } translate([0, 14, -20]) cube([34, 32, 72], center = true); }
}
