// Weather vane
// also: weathervane, wind vane, weathercock, rooster vane
// The tail has more area than the front, so the wind swings the rooster round until its beak and the arrow point into the wind.
place("ground");
pole = 850;       // how high the pole is
bird = 430;       // how long the rooster is
arms = 420;       // how far the letters stand apart
letter = 80;      // how big the letters are
arrow = 620;      // how long the arrow is
tube = 30;        // how thick the pole is
sheet = 2;        // how thick the metal is
k = bird/330; dark = "#2b2d30"; gold = "#d8a63c"; red = "#c8452f"; z1 = pole*0.72; za = pole + 62;
piece("ground spike", "bought", "#3a3d40") { difference() { cylinder(d = tube + 8, h = 160); translate([0, 0, 4]) cylinder(d = tube, h = 200); } translate([0, 0, 2]) cylinder(d = 110, h = 4); translate([0, 0, 6]) for (a = [0, 90]) rotate(a) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { polygon([[-50, 0], [50, 0], [tube/2 + 4, 70], [-tube/2 - 4, 70]]); translate([-tube/2 - 2, -1]) square([tube + 4, 90]); } }
piece("pole", "steel", dark) translate([0, 0, 4]) difference() { cylinder(d = tube, h = pole - 4); translate([0, 0, -1]) cylinder(d = tube - 3, h = pole); }
piece("cross collar", "bought", gold) translate([0, 0, z1]) difference() { cylinder(d = tube + 26, h = 34, center = true); cylinder(d = tube, h = 60, center = true); }
for (i = [0 : 3]) rotate(i*90) { piece("letter arm", "steel", dark) translate([0, -tube/2 - 12, z1]) rotate([90, 0, 0]) cylinder(d = 10, h = arms/2 - tube/2 - 12);
  piece("letter", "steel", gold) translate([0, -arms/2, z1 + 5]) rotate([90, 0, 0]) linear_extrude(sheet + 1, center = true) union() { text(["S", "E", "N", "W"][i], size = letter, halign = "center"); translate([-letter*0.3, -10]) square([letter*0.6, 14]); } }
piece("top spindle", "steel", "#c9ced3") { translate([0, 0, pole - 40]) cylinder(d = tube - 3, h = 40); translate([0, 0, pole - 1]) cylinder(d = 12, h = 110); translate([0, 0, pole]) cylinder(d = tube + 4, h = 6); }
piece("round ball", "bought", gold) translate([0, 0, pole + 6 + 20]) difference() { sphere(d = 44, $fn = 24); cylinder(d = 12, h = 90, center = true); }
module bird2d() { hull() { translate([12, 112]) scale([1.25, 1]) circle(58); translate([-42, 135]) circle(44); } hull() { translate([-42, 140]) circle(42); translate([-76, 222]) circle(23); } translate([-82, 238]) circle(25); polygon([[-100, 250], [-136, 232], [-100, 222]]);     // the rooster, seen from the side
  for (c = [[-96, 266], [-80, 273], [-63, 266]]) translate(c) circle(12); translate([-101, 208]) scale([0.7, 1]) circle(17);
  for (f = [[58, 128, 26, 108, 232, 17, 168, 214], [62, 122, 24, 136, 196, 15, 190, 158], [60, 112, 22, 140, 150, 13, 188, 100]]) { hull() { translate([f[0], f[1]]) circle(f[2]); translate([f[3], f[4]]) circle(f[5]); } hull() { translate([f[3], f[4]]) circle(f[5]); translate([f[6], f[7]]) circle(5); } }
  for (x = [-8, 26]) { translate([x - 4, 0]) square([8, 70]); translate([x - 16, 0]) square([28, 7]); } }
turns([0, 0, pole], [0, 0, 1]) translate([0, 0, za]) rotate(50) {
  piece("turning tube", "bought", gold) translate([0, 0, 4]) difference() { cylinder(d = 20, h = 34, center = true); cylinder(d = 12, h = 90, center = true); }
  piece("arrow", "steel", dark) { for (s = [-1, 1]) translate([0, s*(arrow/4 + 4), 4]) cube([10, arrow/2 - 12, 10], center = true); rotate([90, 0, 90]) linear_extrude(sheet + 1, center = true) { polygon([[-arrow/2 - 70, 4], [-arrow/2, 40], [-arrow/2, -32]]); polygon([[arrow/2 - 20, 9], [arrow/2 + 50, 52], [arrow/2 + 30, 4], [arrow/2 + 50, -44], [arrow/2 - 20, -1]]); } }
  piece("rooster", "steel", red) translate([0, 0, 9]) rotate([90, 0, 90]) linear_extrude(sheet, center = true) scale(k) bird2d(); }
