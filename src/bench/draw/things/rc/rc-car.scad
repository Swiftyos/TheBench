// RC car
// also: radio controlled car, remote control car, RC buggy, off-road buggy
// A buggy you drive from a phone. A motor turns the back wheels, a servo steers, and four springs take the bumps.
place("floor");
base = 280;       // how far apart the axles are
wide = 256;       // how wide it is
wheel = 90;       // how big the wheels are
tyre = 38;        // how wide the wheels are
body = 92;        // how wide the body is
wing = 190;       // how wide the back wing is
lift = 26;        // how high its belly is
r = wheel/2; zt = lift + 3; hx = wide/2 - tyre - 13; hb = 36;
module coil(l) linear_extrude(l, twist = -360*6) translate([8, 0]) circle(d = 2.6, $fn = 8);
module boxes(l, o) hull() for (b = l) translate([0, b[0]*base, zt + b[1]]) cube([body*b[2] - 2*o, 2, b[3] - 2*o], center = true);
module cab(o) boxes([[-0.44, 14, 0.4, 22], [-0.02, 26, 1, 52], [0.32, 24, 0.72, 46]], o);
module roof(o) boxes([[-0.12, 43, 0.7, 10], [-0.05, 70, 0.5, 10], [0.1, 70, 0.5, 10], [0.3, 43, 0.46, 10]], o);
piece("chassis", "aluminium", "#8d9298") translate([0, 0, lift]) linear_extrude(3) hull() { translate([0, -base/2 - 28]) square([44, 8], center = true); square([body + 8, base*0.4], center = true); translate([0, base/2 + 34]) square([60, 8], center = true); }
piece("body shell", "printed plastic", "#1f7fd0") difference() { union() { cab(0); roof(0); } cab(2); roof(2); translate([0, 0, lift - 47]) cube([500, 900, 100], center = true); translate([0, base*0.03, zt + 58]) cube([200, base*0.14, 18], center = true); translate([0, -base*0.12, zt + 60]) cube([body*0.48, base*0.12, 18], center = true); }
piece("window", "clear plastic", "#1b1e23") difference() { roof(2); translate([0, 0, zt + 19]) cube([300, 600, 60], center = true); }
for (e = [-1, 1]) {
  piece(e < 0 ? "front block" : "gearbox", "printed plastic", "#26282c") translate([0, e*base/2, zt + 19]) cube([hb, 46, 38], center = true);
  piece("shock tower", "printed plastic", "#ffd23f") translate([0, e*(base/2 + 25), 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) hull() { translate([0, zt + 2]) square([34, 4], center = true); for (s = [-1, 1]) translate([s*40, r + 62]) circle(d = 16); }
  for (s = [-1, 1]) { y = e*base/2;
    opens([s*(hb/2), y, zt + 8], [0, 1, 0], by = -s*12) piece("suspension arm", "printed plastic", "#26282c") translate([0, y, zt + 4]) linear_extrude(8) difference() { hull() { for (k = [-1, 1]) translate([s*(hb/2 + 4), k*18]) circle(d = 8); translate([s*(hx - 7), 0]) circle(d = 14); } hull() { for (k = [-1, 1]) translate([s*(hb/2 + 13), k*9]) circle(d = 7); translate([s*(hx - 24), 0]) circle(d = 7); } }
    piece("hub", "printed plastic", "#26282c") translate([s*hx, y, r + 2]) cube([14, 24, 44], center = true);
    a = [s*40, r + 62]; b = [s*(hx - 14), zt + 14]; l = norm(a - b); t = atan2((a - b)[0], (a - b)[1]);
    translate([b[0], e*(base/2 + 14), b[1]]) rotate([0, t, 0]) { piece("shock absorber", "bought", "#c9ccd0") { cylinder(d = 5, h = l); translate([0, 0, l*0.42]) cylinder(d = 12, h = l*0.58); for (z = [-2, l - 7]) translate([0, 0, z]) cylinder(d = 19, h = 5); } piece("spring", "bought", "#e0342b") translate([0, 0, 4]) coil(l - 12); }
    turns([s*hx, y, r], [1, 0, 0]) { piece("axle", "steel", "#c9ccd0") translate([s*(hx + tyre*0.5), y, r]) rotate([0, 90, 0]) cylinder(d = 8, h = tyre + 8, center = true);
      translate([s*(wide/2 - tyre/2), y, r]) rotate([0, 90, 0]) { piece("wheel", "printed plastic", "#ffd23f") difference() { cylinder(d = wheel*0.62, h = tyre - 4, center = true); translate([0, 0, s*tyre*0.42]) cylinder(d = wheel*0.5, h = tyre*0.5, center = true); }
        piece("tyre", "rubber", "#1f2124") linear_extrude(tyre, center = true) difference() { union() { circle(d = wheel - 8); for (k = [0 : 20 : 340]) rotate(k) translate([r - 5, 0]) square([10, 7], center = true); } circle(d = wheel*0.62); } } }
  }
}
piece("bumper", "printed plastic", "#ffd23f") translate([0, -base/2 - 48, lift - 4]) linear_extrude(8) hull() { translate([0, 24]) square([44, 8], center = true); for (s = [-1, 1]) translate([s*52, -8]) circle(d = 12); }
for (s = [-1, 1]) piece("wing post", "printed plastic", "#26282c") translate([s*26, base/2 + 25, 0]) rotate([90, 0, 90]) linear_extrude(4, center = true) hull() { translate([6, r + 50]) circle(d = 12); translate([38, r + 92]) circle(d = 12); }
piece("back wing", "printed plastic", "#1f7fd0") translate([-wing/2, base/2 + 36, r + 97]) rotate([90, 0, 90]) linear_extrude(wing) polygon([[0, 0], [58, 16], [60, 21], [30, 12], [2, 4]]);
piece("motor", "bought", "#c9ccd0") translate([hb/2 + 20, base/2 - 30, zt + 20]) rotate([90, 0, 0]) cylinder(d = 34, h = 40);
piece("battery pack", "bought", "#26282c") translate([0, base*0.06, zt + 13]) cube([46, base*0.36, 24], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, base*0.06, zt + 32]) cube([40, 60, 14], center = true);
piece("servo", "bought", "#26282c") translate([0, -base*0.27, zt + 12]) cube([28, 23, 22], center = true);
