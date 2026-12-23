// Toy train
// also: wooden train, push-along train, toy steam train, toy locomotive
// A wooden steam engine that pulls its wagons across the floor. Magnets hold them together, and all the wheels turn.
place("floor");
engine = 156;     // how long the engine is
wagon = 112;      // how long each wagon is
wagons = 2;       // how many wagons there are
wide = 64;        // how wide the train is
wheel = 36;       // how big the wheels are
boiler = 44;      // how thick the boiler is
board = 18;       // how thick the floors are
y0 = -(engine + wagons*(wagon + 10))/2; z1 = wheel + 2; z2 = z1 + board; zc = z2 + boiler/2 - 3; cab = engine*0.3; hc = boiler + 24; red = "#e23b3b"; blue = "#2f7fd1"; yellow = "#ffcf3f"; dark = "#33373d"; green = "#37a65e";
module along(y) translate([0, y, 0]) rotate([-90, 0, 0]) children();
/* One floor with its wheels. The axles go through blocks underneath. */
module floor_(y, l, colour, axles) {
  piece("floor", "wood", colour) { translate([0, y + l/2, z1 + board/2]) cube([wide, l, board], center = true); fillet(5, "upright, top"); }
  for (a = axles) { piece("axle block", "wood", "#d9b382") { translate([0, y + a, (z1 + wheel*0.22)/2]) cube([wide - 28, 22, z1 - wheel*0.22], center = true); hole(9, [y + a, wheel/2], from = "left"); }
    turns([0, y + a, wheel/2], [1, 0, 0]) translate([0, y + a, wheel/2]) rotate([0, 90, 0]) { piece("axle", "wood", "#d9b382") cylinder(d = 8, h = wide, center = true);
      for (s = [-1, 1]) piece("wheel", "hardwood", dark) translate([0, 0, s*(wide/2 - 6.5)]) { cylinder(d = wheel, h = 13, center = true); fillet(2, "outline"); hole(8); } } }
}
module boiler_(d) along(y0 + 16) translate([0, -zc, 0]) cylinder(d = d, h = engine - 20 - cab);
floor_(y0, engine, green, [wheel*0.62, engine/2, engine - wheel*0.62]);
piece("boiler", "hardwood", red) { boiler_(boiler); cut() translate([0, 0, z2 - 50]) cube([200, 2000, 100], center = true); }
piece("front plate", "wood", dark) { along(y0 + 6) translate([0, -zc, 0]) cylinder(d = boiler + 6, h = 10); cut() translate([0, 0, z2 - 50]) cube([200, 2000, 100], center = true); }
piece("lamp", "wood", yellow) along(y0) translate([0, -zc, 0]) cylinder(d1 = 14, d2 = 18, h = 6);
piece("funnel", "wood", dark) difference() { translate([0, y0 + 34, zc]) { cylinder(d = 18, h = boiler/2 + 24); translate([0, 0, boiler/2 + 14]) cylinder(d1 = 18, d2 = 30, h = 16); } boiler_(boiler); }
piece("steam dome", "wood", yellow) difference() { translate([0, y0 + engine*0.46, zc + boiler/2 - 2]) scale([1, 1, 1.1]) sphere(d = 26); boiler_(boiler); }
piece("cab", "wood", blue) { translate([0, y0 + engine - 4 - cab/2, z2 + hc/2]) cube([wide - 8, cab, hc], center = true); cut() translate([0, y0 + engine - 4 - cab/2, z2 + hc*0.64]) cube([99, cab*0.52, hc*0.36], center = true); fillet(3, "front upright, back upright"); }
piece("roof", "wood", red) { translate([0, y0 + engine - 4 - cab/2, z2 + hc]) rotate([90, 0, 0]) linear_extrude(cab + 14, center = true) intersection() { translate([0, -wide*0.7]) circle(r = wide*0.7 + 18); translate([-wide/2 - 3, 0]) square([wide + 6, 40]); } }
for (i = [0 : wagons - 1]) let(y = y0 + engine + 10 + i*(wagon + 10), m = y + wagon/2) {
  floor_(y, wagon, i%2 ? blue : red, [wheel*0.72, wagon - wheel*0.72]);
  for (k = [-1, 0]) piece("magnet", "bought", "#c9ced4") along(y + k*5 - 5) translate([0, -z1 - board/2, 0]) cylinder(d = 12, h = 5);
  if (i%2 == 0) for (a = [-1 : 1], s = [-1, 1]) piece("block", "wood", [yellow, green, blue, "#ef6fa0", red, "#f28c28"][(a + 1)*2 + (s + 1)/2]) { translate([s*14, m + a*wagon*0.28, z2 + 14]) cube(28, center = true); fillet(3); }
  else { for (a = [-1, 1], s = [-1, 1]) piece("post", "wood", yellow) translate([s*(wide/2 - 5), m + a*wagon*0.3, z2]) cylinder(d = 8, h = 34);
    for (l = [[-18, 9], [0, 9], [18, 9], [-9, 24.6], [9, 24.6]]) piece("log", "wood", "#a8743f") along(y + 8) translate([l[0], -z2 - l[1], 0]) cylinder(d = 18, h = wagon - 16); }
}
