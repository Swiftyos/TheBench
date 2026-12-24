// Pomodoro timer
// also: tomato timer, focus timer, study timer, work timer, twenty-five minute timer
// Turn the top of the tomato to set the minutes. The light stays red while you work, and it beeps when it's time for a break.
place("desk");
across = 104;     // how wide the tomato is
height = 84;      // how high the tomato is
wall = 2.4;       // how thick the shell is
band = 15;        // how high the white ring is
leaves = 6;       // how many leaves there are
A = max(across, 98); H = max(height, 76); R = A/2; z0 = H/2 - 5; split = z0 - 1; top = z0 + H/2; floor_ = z0 - 16; b = min(band, 18);
module tomato(o) translate([0, 0, z0]) scale([1, 1, (H/2 + o)/(R + o)]) sphere(r = R + o, $fn = 60);
module above(z) translate([0, 0, z + A]) cube(2*A, center = true);
piece("base", "printed plastic", "#d9382b") difference() { tomato(0); intersection() { tomato(-wall); above(floor_); } above(split); translate([0, 0, -A]) cube(2*A, center = true); }
turns([0, 0, 0], [0, 0, 1]) {
  piece("minute ring", "printed plastic", "#fbf6ea") difference() {
    translate([0, 0, split + 0.8]) cylinder(r = R, h = b, $fn = 60); translate([0, 0, split - 1]) cylinder(r = R - wall - 1, h = b + 9);
    for (i = [0 : 11]) rotate(i*30) { translate([0, -R, split + 1.5]) cube([1.4, 5, 5], center = true); if (i % 2 == 0) translate([0, -R + 1.2, split + b*0.36]) rotate([90, 0, 0]) linear_extrude(3) text(str(i*5), size = b*0.52, halign = "center"); } }
  piece("dial", "printed plastic", "#ec4a38") difference() { union() { intersection() { tomato(0); above(split + 0.8 + b); } } difference() { tomato(-wall); translate([0, 0, top - 26]) cylinder(d = 16, h = 40); } translate([0, 0, 0]) cylinder(d = 6, h = top - 7); }
  piece("leaves", "printed plastic", "#3f8f4f") { for (i = [0 : leaves - 1]) rotate(i*360/leaves + 15) hull() { translate([4, 0, top - 1.5]) cylinder(d = 15, h = 2.6); translate([R*0.66, 0, top - H*0.105]) cylinder(d = 3, h = 2.4); } translate([0, 0, top - 1]) rotate([12, 10, 0]) cylinder(d1 = 9, d2 = 7, h = 17); }
}
piece("knob", "bought", "#8a8d90") translate([0, 0, floor_]) { translate([-6, -6, 0]) cube([12, 12, 9]); cylinder(d = 6, h = top - floor_ - 9); }
piece("LED", "bought", "#ffe08a") translate([0, -R + 2, split - 8]) rotate([90, 0, 0]) { translate([0, 0, -6]) cylinder(d = 8, h = 6); sphere(d = 8); }
piece("microcontroller board", "bought", "#1f6f4a") translate([17.5, 0, floor_ + 4]) cube([21, 51, 8], center = true);
piece("battery pack", "bought", "#3d6fb5") translate([-18, 4, floor_ + 5]) cube([20, 38, 10], center = true);
piece("buzzer", "bought", "#2b2e33") translate([0, 17, floor_]) cylinder(d = 12, h = 9);
piece("power switch", "bought", "#2b2e33") translate([-14, -23, floor_ + 3]) cube([12, 8, 6], center = true);
