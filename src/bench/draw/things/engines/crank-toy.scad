// Crank toy
// also: rocking boat toy, hand crank toy, waves automaton, ship on waves toy
// Turn the handle and the little ship bobs on the waves. Two pins off the middle of the shaft push the painted waves and the ship up and down.
place("desk");
width = 260;      // how wide the box is
depth = 120;      // how deep the box is
height = 130;     // how high the box is
ship = 150;       // how long the ship is
sail = 130;       // how high the mast is
throw = 10;       // how far the waves move, up and down
wood = 9;         // how thick the box wood is
zc = height*0.42; zt = height; zw = zt + 8; navy = "#23508c"; blue = "#2f7fc4"; pale = "#7cc0ea"; red = "#d5382c"; pine = "#e2c08d"; dark = "#7a4a2a"; gold = "#ffc93c"; n = 48; L = width + 20; zs = zt + 26;
module wave(a, ph, top, bot) polygon(concat([[-L/2, bot], [L/2, bot]], [for (i = [n : -1 : 0]) [-L/2 + i*L/n, top + a*sin(i*360*3/n + ph)]]));
piece("bottom", "plywood", pine) translate([0, 0, wood/2]) cube([width + 24, depth + 24, wood], center = true);
for (s = [-1, 1]) piece("side", "plywood", pine) translate([s*(width/2 - wood/2), 0, wood]) translate([-wood/2, -depth/2, 0]) cube([wood, depth, height - wood]);
piece("back", "plywood", pine) translate([0, depth/2 - 3, wood]) translate([-width/2 + wood, -3, 0]) cube([width - 2*wood, 6, height - wood]);
turns([0, 0, zc], [1, 0, 0]) translate([0, 0, zc]) rotate([0, 90, 0]) {
  piece("shaft", "wood", dark) translate([0, 0, -width/2 - 8]) cylinder(d = 12, h = width + 44);
  piece("cam", "plywood", red) translate([-throw, 0, 0]) difference() { cylinder(d = 56, h = 12, center = true); translate([throw, 0, 0]) cylinder(d = 12, h = 20, center = true); }
  translate([0, 0, width/2 + 22]) rotate(60) { piece("crank arm", "wood", red) hull() { cylinder(d = 26, h = 12); translate([50, 0, 0]) cylinder(d = 22, h = 12); } piece("crank handle", "wood", gold) translate([50, 0, 6]) { cylinder(d = 10, h = 10); translate([0, 0, 6]) cylinder(d1 = 18, d2 = 24, h = 38); } }
}
piece("front wave", "plywood", navy) translate([0, -depth/2 - 0.1, 0]) rotate([90, 0, 0]) linear_extrude(6) wave(11, 0, zt + 14, 0);
piece("back wave", "plywood", pale) translate([0, depth/2 - 6.1, 0]) rotate([90, 0, 0]) linear_extrude(6) wave(11, 60, zt + 38, wood);
piece("guide bar", "wood", pine) translate([0, 0, zt - 10]) difference() { cube([width - 2*wood, 34, 12], center = true); translate([0, 0, 0]) cylinder(d = 13, h = 30, center = true); }
slides([0, 0, -1], by = throw) {
  piece("follower", "wood", dark) translate([0, 0, zc + 28 + throw]) cylinder(d = 34, h = 8);
  piece("push rod", "wood", dark) translate([0, 0, zc + 36 + throw]) cylinder(d = 12, h = zs - zc - 36 - throw + 6);
  piece("middle wave", "plywood", blue) translate([0, -20, 0]) rotate([90, 0, 0]) linear_extrude(6) intersection() { wave(11, 180, zt + 24, zt + 2); square([width - 34, 900], center = true); }
  piece("wave block", "wood", dark) translate([0, -13, zt + 10]) cube([40, 14, 16], center = true);
  translate([0, 4, zs]) rotate([0, -6, 0]) {
    piece("hull", "wood", red) hull() { translate([0, 0, 1]) cube([ship*0.56, 22, 2], center = true); translate([ship*0.02, 0, 30]) cube([ship*0.8, 34, 4], center = true); translate([ship*0.5, 0, 34]) cylinder(d = 5, h = 6, center = true); translate([-ship*0.4, 0, 33]) cube([14, 30, 8], center = true); }
    piece("cabin", "wood", "#f7f5ef") translate([-ship*0.24, 0, 46]) cube([ship*0.24, 26, 22], center = true);
    piece("mast", "wood", dark) translate([ship*0.08, 0, 26]) cylinder(d = 8, h = sail);
    piece("sail", "cloth", "#f7f5ef") translate([ship*0.08, 0, 32]) rotate([90, 0, 0]) linear_extrude(2, center = true) { polygon([[5, 14], [ship*0.36, 14], [5, sail - 14]]); polygon([[-5, 20], [-ship*0.32, 26], [-5, sail - 10]]); }
    piece("flag", "cloth", gold) translate([ship*0.08, 0, 26 + sail - 16]) rotate([90, 0, 0]) linear_extrude(2, center = true) polygon([[4, 0], [30, 8], [4, 16]]);
  }
}
