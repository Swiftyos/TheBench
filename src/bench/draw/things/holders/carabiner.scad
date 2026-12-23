// Key carabiner
// also: carabiner, key clip, snap hook, key ring clip, keychain clip, bag clip
// A printed ring with a gate that springs shut, for hanging keys on a bag or a belt loop. It's for keys and nothing heavier.
place("hand");
height = 90;      // how high the ring is
width = 48;       // how wide the ring is
bar = 9;          // how wide the bar is
thick = 9;        // how thick the bar is
keys = 2;         // how many keys there are
holds(0.3, "a bunch of keys", "ring");
r1 = width/2 - bar; r2 = r1*0.72; zb = 78; cz = r2 + bar; tz = height - width/2; za = cz + 9; ze = tz + 3; xm = r1 + bar/2; cols = ["#d9a62e", "#c3cbd0", "#c8763d"];
module hole() hull() { translate([0, tz]) circle(r = r1, $fn = 60); translate([r1 - r2, cz]) circle(r = r2, $fn = 48); }
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
translate([0, 0, zb]) {
  piece("ring", "printed plastic", "#d1495b") difference() {
    flat(thick) difference() { offset(bar) hole(); hole(); polygon([[r1 - 2, za], [r1 + bar + 2, za], [r1 + bar + 2, ze - 5], [r1 - 2, ze + 1]]); }
    translate([xm, 0, za - 5]) cube([bar + 4, thick/3 + 0.5, 12], center = true);
  }
  opens([xm, 0, za - 5], [0, 1, 0], by = -28) piece("gate", "printed plastic", "#f2c230") {
    flat(thick) polygon([[r1, za + 6], [r1 + 4.5, za + 0.4], [r1 + bar, za + 0.4], [r1 + bar, ze - 5.1], [r1, ze - 0.1]]);
    flat(thick/3) union() { translate([xm, za - 5]) circle(d = bar - 1.2, $fn = 30); translate([xm - bar/2 + 2, za - 5]) square([bar - 2.6, 8]); }
  }
  piece("gate pin", "bought", "#c3cbd0") translate([xm, 0, za - 5]) rotate([90, 0, 0]) cylinder(d = 3, h = thick + 1, center = true, $fn = 20);
  piece("spring wire", "bought", "#c3cbd0") for (q = [[[r1 - 0.7, za - 9], [r1 - 0.7, za + 16]], [[r1 - 0.7, za - 9], [r1 + 2, za - 11]]]) hull() for (e = q) translate([e[0], 0, e[1]]) sphere(d = 1.3, $fn = 12);
  translate([r1 - r2, 0, bar - 13.2]) {
    piece("key ring", "bought", "#aeb7bc") rotate([0, 90, 0]) rotate_extrude($fn = 60) translate([14, 0]) circle(d = 2, $fn = 14);
    for (k = [0 : keys - 1]) { s = k - (keys - 1)/2; piece("key", "bought", cols[k % 3]) translate([0, s*2.6, -13.9]) rotate([0, s*38, 0]) translate([0, 0, 0.9]) flat(2.2) difference() { union() { translate([0, -8]) { circle(d = 25, $fn = 36); } polygon([[-4.5, -18], [4.5, -18], [4.5, -50], [0, -55], [-1.5, -53], [-4.5, -49], [-2.5, -46], [-4.5, -43], [-4.5, -40], [-2, -37.5], [-4.5, -35], [-4.5, -31], [-2.5, -28.5], [-4.5, -26]]); } translate([0, -3.4]) circle(d = 7, $fn = 24); } }
  }
}
