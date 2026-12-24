// Alarm clock
// also: twin bell alarm clock, bedside clock, wake-up clock, bell clock
// A round clock with two bells on top. At the time you set, a small hammer shakes between them and wakes everybody up.
place("desk");
across = 112;     // how wide the clock is
depth = 50;       // how deep the clock is
bell = 52;        // how big the bells are
wall = 2.6;       // how thick the case is
foot = 26;        // how long the feet are
A = max(across, 96); R = A/2; d = max(depth, 46); zc = (R - 3 + (foot - 4)*cos(20))*cos(35) + 6.5; f = -d/2;
module drum(r, t, y) translate([0, y, zc]) rotate([-90, 0, 0]) cylinder(r = r, h = t);
piece("case", "printed plastic", "#2a9d8f") difference() { drum(R, d, f); drum(R - 7, 12, f - 1); drum(R - wall, d, f + 6); }
piece("back", "printed plastic", "#237f74") drum(R - wall - 0.2, 3, d/2 - 3);
piece("glass", "clear plastic", "#f4f6f6") drum(R - 7, 3, f);
piece("clock face", "card", "#fbf8ef") drum(R - wall - 0.3, 1, f + 7);
for (i = [1 : 12]) piece("number", "card", "#22252a") translate([(R - 17)*sin(i*30), f + 7, zc + (R - 17)*cos(i*30) - R*0.1]) rotate([90, 0, 0]) linear_extrude(1) text(str(i), size = R*0.2, halign = "center");
turns([0, 0, zc], [0, 1, 0]) piece("minute hand", "aluminium", "#2b2e33") translate([0, f + 4.6, zc]) rotate([90, 0, 0]) rotate(-58) { cylinder(d = 9, h = 0.8); translate([-1.6, -8, 0]) cube([3.2, R - 14, 0.8]); }
turns([0, 0, zc], [0, 1, 0]) piece("hour hand", "aluminium", "#e4572e") translate([0, f + 5.5, zc]) rotate([90, 0, 0]) rotate(52) { cylinder(d = 11, h = 0.7); translate([-2.2, -6, 0]) cube([4.4, R*0.56, 0.7]); }
piece("clock movement", "bought", "#26282c") translate([0, f + 8, zc]) rotate([-90, 0, 0]) { translate([-28, -28, 0]) cube([56, 56, 16]); translate([0, 0, -4.3]) cylinder(d = 6, h = 5); }
piece("solenoid", "bought", "#8a8d90") translate([0, 6, zc + R - 15]) cube([24, 20, 14], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 7, zc - 14]) cube([51, 8, 21], center = true);
for (s = [-1, 1]) translate([0, 0, zc]) rotate([0, s*37, 0]) translate([0, 0, R]) {
  piece("bell post", "bought", "#c9ccd0") translate([0, 0, -4]) cylinder(d = 7, h = bell*0.42 + 6);
  piece("bell", "bought", "#e0b23c") translate([0, 0, 5]) difference() { scale([1, 1, 0.84]) sphere(d = bell); scale([1, 1, 0.84]) sphere(d = bell - 4); translate([0, 0, -bell]) cube(2*bell, center = true); } }
for (s = [-1, 1], y = [-1, 1]) piece("foot", "printed plastic", "#2b2e33") translate([0, y*d*0.36, zc]) rotate([0, s*145, 0]) translate([0, 0, R - 3]) rotate([-y*20, 0, 0]) { cylinder(d1 = 12, d2 = 9, h = foot - 4); translate([0, 0, foot - 4]) sphere(d = 13); }
opens([0, 0, zc + R - 4], [0, 1, 0], by = 9) piece("hammer", "bought", "#c9ccd0") translate([0, 6, zc + R - 8]) { cylinder(d = 4, h = 40); translate([0, 0, 38]) rotate([0, 90, 0]) cylinder(d = 13, h = 16, center = true); }
