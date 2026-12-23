// Tank robot
// also: tracked robot, robot tank, crawler robot, caterpillar robot, tracked rover
// It rolls on two rubber tracks instead of wheels, so it climbs over rough ground and turns on the spot. A camera on top looks where it's going.
place("floor");
length = 270;     // how long the tracks are
width = 210;      // how wide it is over the tracks
track = 42;       // how wide each track is
wheel = 58;       // how big the end wheels are across
rollers = 3;      // how many small wheels there are between them
belt = 4;         // how thick the rubber track is
cleat = 4; r = wheel/2 + belt; zc = r + cleat; apart = length/2 - zc; side = (width - track)/2; inner = width - 2*track - 8; top = 2*zc + 6; n = floor(2*apart/17); run = 2*apart - wheel; rd = min(wheel*0.45, run/rollers - 3);
module loop(o) hull() for (s = [-1, 1]) translate([s*apart, 0]) circle(r = wheel/2 + o);
module tub(o) rotate([90, 0, 90]) linear_extrude(inner - 2*o, center = true) offset(-max(o, 0.001)) polygon([[-apart - 26, zc - 6], [-apart + 4, 16], [apart + 12, 16], [apart + 20, top], [-apart - 8, top], [-apart - 26, zc + 14]]);
for (s = [-1, 1]) {
  piece("track", "rubber", "#2a2d31") translate([s*side, 0, zc]) rotate([90, 0, 90]) linear_extrude(track, center = true) {
    difference() { loop(belt); loop(0); }
    for (i = [0 : n - 1], t = [-1, 1]) translate([(i - (n - 1)/2)*2*apart/n, t*(r + cleat/2 - 0.5)]) square([6, cleat + 1], center = true);
    for (e = [0, 180], a = [-60 : 30 : 60]) translate([e > 0 ? -apart : apart, 0]) rotate(a + e) translate([r + cleat/2 - 0.5, 0]) square([cleat + 1, 6], center = true);
  }
  for (e = [-1, 1]) turns([s*side, e*apart, zc], [1, 0, 0]) piece(e > 0 ? "drive wheel" : "idler wheel", "printed plastic", "#f4f1e8") translate([s*side, e*apart, zc]) rotate([0, 90, 0]) difference() { cylinder(d = wheel - 0.6, h = track - 6, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.29, 0, 0]) cylinder(d = wheel*0.17, h = track, center = true); }
  piece("axle", "steel", "#b9bdc2") translate([s*(inner/2 - 8), -apart, zc]) rotate([0, 90, 0]) translate([0, 0, s*(track + 8)/2]) cylinder(d = 8, h = track + 8, center = true);
  for (i = [0 : rollers - 1]) { y = -run/2 + (i + 0.5)*run/rollers; z = cleat + belt + rd/2;
    turns([s*side, y, z], [1, 0, 0]) piece("roller", "printed plastic", "#f4f1e8") translate([s*side, y, z]) rotate([0, 90, 0]) cylinder(d = rd, h = track - 6, center = true);
    piece("roller pin", "steel", "#b9bdc2") translate([s*(inner/2 - 8), y, z]) rotate([0, 90, 0]) translate([0, 0, s*(track + 8)/2]) cylinder(d = 6, h = track + 8, center = true); }
  piece("gear motor", "bought", "#f2c230") translate([s*(inner/2 - 13), apart - 21, zc]) { cube([19, 64, 22], center = true); rotate([0, 90, 0]) translate([0, 21, s*(track/2 + 8)]) cylinder(d = 6, h = track + 2, center = true); }
}
piece("hull", "printed plastic", "#1f9e8f") difference() { tub(0); tub(3); translate([0, 0, top]) cube([inner - 6, 2*apart - 6, 12], center = true); }
piece("lid", "printed plastic", "#26b3a2") translate([0, 0, top]) linear_extrude(4) offset(10) square([width - 26, 2*apart + 6], center = true);
piece("battery box", "bought", "#26282c") translate([0, -apart + 40, 19 + 8]) cube([62, 58, 16], center = true);
piece("microcontroller board", "bought", "#1c5d99") translate([0, 6, 19 + 7]) cube([54, 54, 14], center = true);
piece("servo", "bought", "#2b2e33") translate([0, -apart*0.4, top + 4 + 9]) cube([30, 30, 18], center = true);
turns([0, -apart*0.4, top + 22], [0, 0, 1], by = 180) translate([0, -apart*0.4, top + 22]) {
  piece("camera head", "printed plastic", "#ff8a3d") rotate([90, 0, 0]) linear_extrude(44, center = true) offset(9) translate([0, 26]) square([58, 34], center = true);
  piece("camera", "bought", "#17191c") translate([0, -22, 26]) rotate([90, 0, 0]) { cylinder(d = 30, h = 8); cylinder(d = 20, h = 13); }
  for (s = [-1, 1]) piece("LED", "bought", "#fff2b0") translate([s*28, -22, 26]) rotate([90, 0, 0]) cylinder(d = 9, h = 5);
}
piece("switch", "bought", "#d13b2e") translate([width*0.22, apart*0.7, top + 4]) cylinder(d = 16, h = 8);
