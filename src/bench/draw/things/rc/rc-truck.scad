// RC truck
// also: RC monster truck, remote control truck, radio controlled truck, RC pickup
// A pickup body high over four huge wheels. A motor turns both axles, long springs soak up the jumps, and a servo steers.
place("floor");
base = 290;       // how far apart the front and back wheels are
wide = 330;       // how wide it is over the wheels
wheel = 150;      // how big the wheels are across
tyre = 82;        // how wide the wheels are
body = 170;       // how wide the body is
length = 430;     // how long the body is
lift = 128;       // how high the body sits
r = wheel/2; rail = 96; zf = lift - 22; hx = wide/2 - tyre;
module coil(l) linear_extrude(l, twist = -360*6) translate([11, 0]) circle(d = 3.6, $fn = 8);
module cab(o) hull() { translate([0, -length*0.03, lift + 56 - o]) cube([body - 6 - 2*o, length*0.34 - 2*o, 4], center = true); translate([0, length*0.01, lift + 112 - o]) cube([body - 40 - 2*o, length*0.2 - 2*o, 4], center = true); }
module side(w) rotate([90, 0, 90]) linear_extrude(w, center = true) children();
module arches(o) for (e = [-1, 1]) translate([e*base/2, r - 4]) circle(r = r + o);
module lower() difference() { polygon([[-length/2, lift + 6], [-length/2 + 8, lift + 50], [-length*0.2, lift + 58], [length/2, lift + 58], [length/2, lift + 6]]); arches(10); }
piece("frame", "printed plastic", "#26282c") for (s = [-1, 1]) { translate([s*rail/2, 0, zf]) cube([10, base + 90, 18], center = true); for (y = [-0.62, -0.41, -0.2, 0.2, 0.62]) translate([0, y*base, zf]) cube([rail + 10, 14, 12], center = true); }
piece("body", "printed plastic", "#7b3fa0") { difference() { side(body) lower(); translate([0, 0, -3]) side(body - 5) offset(-2) polygon([[-length/2, lift - 40], [-length/2 + 8, lift + 50], [-length*0.2, lift + 58], [length/2, lift + 58], [length/2, lift - 40]]); translate([0, length*0.32, lift + 50]) cube([body - 16, length*0.3, 30], center = true); }
  difference() { cab(0); cab(2.5); translate([0, 0, lift + 82]) cube([body*0.68, length, 34], center = true); translate([0, length*0.005, lift + 82]) cube([body*2, length*0.17, 34], center = true); } }
piece("bed", "printed plastic", "#26282c") translate([0, length*0.32, lift + 38]) difference() { cube([body - 16, length*0.3, 40], center = true); translate([0, 0, 3]) cube([body - 22, length*0.3 - 6, 40], center = true); }
piece("window", "clear plastic", "#1b1e23") difference() { cab(2.6); cab(5); }
piece("grille", "printed plastic", "#26282c") translate([0, -length/2 + 1, lift + 28]) cube([body*0.5, 8, 24], center = true);
for (s = [-1, 1]) { piece("LED", "bought", "#fff2b0") translate([s*body*0.36, -length/2 + 6, lift + 30]) rotate([90, 0, 0]) cylinder(d = 22, h = 10); piece("body post", "printed plastic", "#26282c") for (e = [-1, 1]) translate([s*rail/2, e*base*0.14, zf + 9]) cylinder(d = 9, h = lift + 46.8 - zf); }
piece("bumper", "steel", "#c9ccd0") translate([0, -base*0.62 - 12, zf + 2]) rotate([0, 90, 0]) cylinder(d = 16, h = body*0.9, center = true);
for (e = [-1, 1]) { y = e*base/2;
  piece("axle case", "printed plastic", "#ff8a1f") translate([0, y, r]) { rotate([0, 90, 0]) cylinder(d = 26, h = 2*hx - 4, center = true); sphere(d = 56); }
  turns([0, y, r], [1, 0, 0]) { piece("axle", "steel", "#c9ccd0") translate([0, y, r]) rotate([0, 90, 0]) cylinder(d = 10, h = wide - 20, center = true);
    for (s = [-1, 1]) translate([s*(wide - tyre)/2, y, r]) rotate([0, 90, 0]) {
      piece("wheel", "printed plastic", "#ff8a1f") difference() { cylinder(d = wheel*0.58, h = tyre - 8, center = true); translate([0, 0, s*tyre*0.4]) cylinder(d = wheel*0.46, h = tyre*0.5, center = true); for (k = [0 : 72 : 288]) rotate(k) translate([wheel*0.16, 0, 0]) cylinder(d = 13, h = tyre*2, center = true); }
      piece("tyre", "rubber", "#1f2124") linear_extrude(tyre, center = true) difference() { union() { circle(d = wheel - 14); for (k = [0 : 18 : 342]) rotate(k) translate([r - 8, 0]) square([16, 13], center = true); } circle(d = wheel*0.58); }
    } }
  for (s = [-1, 1]) translate([s*(hx - 20), y, r + 10]) { l = zf + 8 - r - 10; tilt = atan((rail/2 + 10 - hx + 20)/l); rotate([0, s*tilt, 0]) { piece("shock absorber", "bought", "#c9ccd0") { cylinder(d = 7, h = l + 24); for (z = [0, l + 12]) translate([0, 0, z]) cylinder(d = 26, h = 6); } piece("spring", "bought", "#ffd23f") translate([0, 0, 6]) coil(l + 6); } }
}
piece("motor", "bought", "#8d9298") translate([0, 0, zf - 9 - 18]) rotate([90, 0, 0]) cylinder(d = 36, h = 60, center = true);
piece("battery pack", "bought", "#ffd23f") translate([0, 0, zf + 6 + 13]) cube([46, 130, 26], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, zf + 39]) cube([54, 70, 14], center = true);
piece("servo", "bought", "#26282c") translate([0, -base*0.41, zf + 26]) cube([40, 20, 40], center = true);
