// Go-kart
// also: go cart, kart, racing kart, petrol go-kart, motor kart
// A low frame of steel tube, a bucket seat, and a small engine beside it that drives the back axle by a chain.
place("outside");
base = 1040;      // how far apart front and back wheels are
track = 960;      // how far apart the back wheels are
rear = 280;       // how big the back wheels are
front = 260;      // how big the front wheels are
steer = 300;      // how big the steering wheel is
seat = 400;       // how wide the seat is
clear = 45;       // how high the frame is off the ground
holds(85, "a driver", "kart seat");
rr = rear/2; rf = front/2; ry = 430; fy = ry - base; y0 = fy - 130; d = 30; zf = clear + d/2; zt = clear + d; xr = 230; xt = track/2 - 90; dark = "#2b2d30"; steel = "#c9ced3"; red = "#d9342b"; yel = "#f2b824"; ex = -350; ey = 140; cx = -xr - 34; xs = xr + 150;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 16); }
module pipe(n, p, q, d, k) piece(n, "steel", k) difference() { rod(p, q, d); e = (q - p)/norm(q - p); rod(p - e, q + e, d - 3); }
module turn90() rotate([0, 90, 0]) children();
module wheel_at(x, y, R, w, b) translate([x, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - 34, 0]) offset(14) square([40, w - 28], center = true); piece("wheel", "bought", yel) difference() { cylinder(d = 2*R - 108, h = w - 44, center = true); cylinder(d = b, h = 300, center = true); } }
turns([0, ry, rr], [1, 0, 0]) { for (s = [-1, 1]) wheel_at(s*track/2, ry, rr, 170, 30); piece("back axle", "steel", steel) translate([0, ry, rr]) turn90() cylinder(d = 30, h = track + 150, center = true); piece("sprocket", "bought", steel) translate([cx, ry, rr]) turn90() difference() { cylinder(d = 170, h = 5, center = true); cylinder(d = 30, h = 8, center = true); } }
for (s = [-1, 1]) { pipe("long tube", [s*xr, y0 + 15, zf], [s*xr, ry + 90, zf], d, red);
  piece("axle bearing", "bought", steel) translate([s*xr, ry, 0]) difference() { hull() { translate([0, 0, rr]) turn90() cylinder(d = 74, h = 26, center = true); translate([0, 0, zt + 3]) cube([26, 90, 6], center = true); } translate([0, 0, rr]) turn90() cylinder(d = 30, h = 60, center = true); }
  pipe("front wheel arm", [s*(xr + 14), fy, zf], [s*(xt - 82), fy, zf], d, red); piece("wheel fork", "steel", dark) translate([s*(xt - 74), fy, 0]) { translate([0, 0, (rf + zf)/2]) cube([16, 50, abs(rf - zf) + 60], center = true); translate([0, 60, zf + 42]) cube([16, 90, 10], center = true); }
  turns([s*xt, fy, rf], [1, 0, 0]) { wheel_at(s*(xt + 10), fy, rf, 120, 17); piece("front axle", "steel", steel) translate([s*xt, fy, rf]) turn90() cylinder(d = 17, h = 172, center = true); }
  pipe("steering rod", [s*8, fy + 92, zf + 53], [s*(xt - 74), fy + 92, zf + 53], 12, steel); pipe("column stand", [s*140, -40, zt + 6], [s*18, -190, 330], 20, red);
  pipe("side bar", [s*xs, fy + 200, zf], [s*xs, ry - 210, zf], 25, red); for (y = [fy + 230, ry - 240]) pipe("side bar arm", [s*(xr + 14), y, zf], [s*(xs - 12), y, zf], 20, red);
  piece("pedal", "steel", s < 0 ? "#3f9f58" : yel) translate([s*110, y0 + 94, zt - 3]) rotate([-18, 0, 0]) { translate([0, 0, 60]) cylinder(d = 12, h = 120, center = true); translate([0, 6, 112]) cube([70, 6, 60], center = true); } }
for (y = [y0 + 94, fy, -40, 200]) pipe("cross tube", [-xr + 14, y, zf], [xr - 14, y, zf], d, red);
for (y = [y0, ry + 105]) pipe("end tube", [-xr - 15, y, zf], [xr + 15, y, zf], d, red);
piece("floor tray", "aluminium", steel) translate([0, y0/2 - 20, clear - 1]) cube([2*xr + 20, -y0 - 40, 2], center = true);
piece("front bumper", "steel", dark) { for (s = [-1, 1]) rod([s*150, y0 - 10, zf], [s*150, y0 - 70, zf + 40], 25); rod([-270, y0 - 70, zf + 40], [270, y0 - 70, zf + 40], 25); }
translate([0, y0 - 85, zf + 40]) rotate([-28, 0, 0]) { piece("nose", "printed plastic", red) linear_extrude(210, scale = [0.72, 1]) square([440, 5], center = true); piece("number", "paper", "#ffffff") translate([0, -2.5, 105]) rotate([90, 0, 0]) linear_extrude(1) text("7", size = 130, halign = "center", valign = "center"); }
P = [0, fy + 92, zf + 44]; Q = [0, -90, 490]; v = (Q - P)/norm(Q - P); pipe("steering column", P, Q, 20, steel);
turns(Q, v) translate(Q) rotate([-acos(v[2]), 0, 0]) piece("steering wheel", "bought", dark) { rotate_extrude($fn = 36) translate([steer/2 - 14, 0]) circle(d = 28, $fn = 10); cylinder(d = 70, h = 16, center = true); for (b = [30, 150, 270]) rotate(b) translate([0, -14, -3]) cube([steer/2 - 14, 28, 6]); }
translate([0, 130, zt]) piece("kart seat", "bought", dark) difference() { hull() { translate([0, -140, 30]) cube([seat*0.8, 40, 60], center = true); translate([0, 60, 35]) cube([seat, 160, 70], center = true); translate([0, 190, 420]) cube([seat*0.86, 40, 60], center = true); } hull() { translate([0, -180, 66]) cube([seat*0.74, 40, 90], center = true); translate([0, 24, 66]) cube([seat - 40, 150, 70], center = true); translate([0, 150, 510]) cube([seat*0.78, 40, 120], center = true); } }
piece("fuel tank", "bought", "#f7f3e6") translate([0, -240, clear]) { translate([0, 0, 60]) cube([130, 170, 120], center = true); cylinder(d = 44, h = 138); }
piece("engine plate", "steel", dark) translate([ex + 30, ey, zt + 2.5]) cube([210, 190, 5], center = true);
piece("petrol engine", "bought", "#8d9298") translate([ex, ey, zt + 5]) { translate([0, 0, 65]) cube([130, 160, 130], center = true); translate([0, 0, 130]) { cylinder(d = 84, h = 104); for (i = [0 : 5]) translate([0, 0, 10 + i*17]) cube([116, 116, 6], center = true); } translate([0, 0, 65]) turn90() cylinder(d = 17, h = 92); }
piece("exhaust", "bought", steel) translate([ex, ey + 58, zt + 190]) { rotate([-90, 0, 0]) cylinder(d = 30, h = 40); translate([0, 60, -30]) cylinder(d = 56, h = 150); }
piece("chain", "bought", "#55595e") translate([cx, 0, 0]) rotate([90, 0, 90]) linear_extrude(7, center = true) difference() { hull() { translate([ey, zt + 70]) circle(r = 30); translate([ry, rr]) circle(r = 91); } hull() { translate([ey, zt + 70]) circle(r = 23); translate([ry, rr]) circle(r = 85); } }
piece("engine sprocket", "bought", steel) translate([cx, ey, zt + 70]) turn90() difference() { cylinder(d = 46, h = 5, center = true); cylinder(d = 17, h = 8, center = true); }
