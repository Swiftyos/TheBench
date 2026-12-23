// Time-lapse camera
// also: timelapse camera, slow-motion pan camera, interval camera, plant growth camera
// It takes a picture every minute and turns a tiny bit each time. Played back fast, clouds race and flowers open.
place("desk");
width = 104;      // how wide the camera is
height = 72;      // how high the camera is
depth = 44;       // how deep the camera is
wall = 2.4;       // how thick the case is
base = 104;       // how big the round base is
legs = 130;       // how high the legs are
w = max(width, 94); h = max(height, 66); d = max(depth, 42); f = -d/2; B = max(base, 92); zb = legs; bh = 42; zc = zb + bh + 6;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c);
module front(x, z) translate([x, f, zc + z]) rotate([90, 0, 0]) children();
for (a = [90 : 120 : 330]) piece("leg", "printed plastic", "#26282c") rotate(a) { hull() { translate([B*0.3, 0, zb - 6]) sphere(d = 18); translate([B*0.92, 0, 7]) sphere(d = 14); } }
piece("base", "printed plastic", "#ff7a3d") difference() { translate([0, 0, zb - 3]) cylinder(d = B, h = bh + 3, $fn = 48); translate([0, 0, zb + wall]) cylinder(d = B - 2*wall, h = bh, $fn = 48); for (a = [0 : 15 : 345]) rotate(a) translate([0, -B/2, zb + bh - 5]) cube([1.6, 3, a % 45 == 0 ? 20 : 9], center = true); }
piece("base lid", "printed plastic", "#f5f2ea") translate([0, 0, zb + bh]) cylinder(d = B, h = 3, $fn = 48);
piece("gear motor", "bought", "#e8b93d") translate([8, 0, zb + bh - 9.5]) cube([64, 22, 19], center = true);
piece("battery pack", "bought", "#3d6fb5") translate([0, 0, zb + wall + 9]) cube([70, 38, 18], center = true);
piece("power switch", "bought", "#26282c") translate([0, -B/2 + 1, zb + 14]) cube([14, 11, 8], center = true);
turns([0, 0, 0], [0, 0, 1]) {
  piece("turntable", "printed plastic", "#26282c") { translate([0, 0, zb + bh + 3.6]) cylinder(d = B*0.72, h = 2.4, $fn = 40); translate([0, 0, zb + bh - 1]) cylinder(d = 8, h = 6); }
  piece("case", "printed plastic", "#f5f2ea") difference() { translate([0, 0, zc]) block(w, h, d, 10); translate([0, wall, zc + wall]) block(w - 2*wall, h - 2*wall, d, 8); front(-w*0.29, h*0.72) cube([31, 15, 9], center = true); }
  piece("back", "printed plastic", "#c9c3b4") translate([0, d/2 - wall/2, zc + wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, 8);
  piece("lens", "bought", "#26282c") front(w*0.16, h*0.5) { difference() { cylinder(d = 50, h = 22, $fn = 40); translate([0, 0, 8]) cylinder(d1 = 28, d2 = 44, h = 15); } translate([0, 0, -12]) cylinder(d = 34, h = 13); }
  piece("lens glass", "bought", "#4a7fc0") front(w*0.16, h*0.5) translate([0, 0, 7]) scale([1, 1, 0.35]) sphere(d = 27);
  piece("display", "bought", "#dbe8cf") difference() { front(-w*0.29, h*0.72) translate([0, 0, -wall - 2]) cube([36, 20, 4], center = true); front(-w*0.29, h*0.72) translate([0, -4.4, -wall - 1.2]) linear_extrude(3) text("0:60", size = 9, halign = "center"); }
  piece("button", "bought", "#ff3b3b") translate([-w*0.3, 0, zc + h]) { translate([0, 0, -8]) cylinder(d = 14, h = 11); cylinder(d = 19, h = 1.6); }
  piece("knob", "bought", "#26282c") front(-w*0.32, h*0.32) { cylinder(d = 17, h = 8); translate([0, 0, -10]) cylinder(d = 7, h = 10); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - wall - 4.4, zc + h*0.5]) cube([51, 8, 21], center = true);
}
