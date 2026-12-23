// Metal detector
// also: treasure finder, coin finder, beach detector, treasure detector
// Sweep the round coil over the ground. When there's metal underneath, it beeps and the number jumps.
place("hand");
length = 1180;    // how long it is
coil = 250;       // how wide the coil is
angle = 36;       // how steep the pole is, degrees
grip = 330;       // how far the grip is from the arm rest
arm = 104;        // how wide the arm rest is
wall = 2.4;       // how thick the walls of the box are
low = 30; L = length; bw = 118; bl = 150; bh = 52; yb = L - grip - 100; cut = L*0.46;
module ring(r1, r2, h) linear_extrude(h) difference() { circle(r = r2, $fn = 60); circle(r = r1, $fn = 60); }
module slab(w, l, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(l/2 - c)]) circle(r = c, $fn = 32);
translate([0, -L*cos(angle)/2, low]) {
  piece("search coil", "bought", "#ff7a3d") { ring(coil/2 - 30, coil/2, 20); translate([0, 0, 0]) linear_extrude(16) { square([34, coil - 40], center = true); square([coil - 40, 22], center = true); } translate([0, 0, 16]) for (s = [-1, 1]) translate([s*17, 0, 0]) hull() { translate([0, 0, 0.5]) cube([8, 44, 1], center = true); translate([0, 0, 28]) rotate([0, 90, 0]) cylinder(d = 24, h = 8, center = true); } }
  translate([0, 0, 44]) rotate([angle, 0, 0]) {
    piece("lower pole", "plastic", "#26282c") { rotate([-90, 0, 0]) cylinder(d = 25, h = cut); rotate([0, 90, 0]) cylinder(d = 25, h = 26, center = true); }
    piece("hinge bolt", "bought", "#ffc53d") rotate([0, 90, 0]) { cylinder(d = 8, h = 56, center = true); translate([0, 0, 24]) cylinder(d = 24, h = 8); translate([0, 0, -32]) cylinder(d = 24, h = 8); }
    piece("upper pole", "aluminium", "#c3c8cc") translate([0, cut - 120, 0]) rotate([-90, 0, 0]) difference() { cylinder(d = 30, h = L - cut + 120); translate([0, 0, 120]) cylinder(d = 26, h = L); translate([0, 0, -1]) cylinder(d = 25, h = 121.1); }
    piece("collar", "bought", "#ff7a3d") translate([0, cut - 136, 0]) rotate([-90, 0, 0]) difference() { cylinder(d = 42, h = 40); translate([0, 0, 16]) cylinder(d = 30, h = 50); translate([0, 0, -1]) cylinder(d = 25, h = 60); }
    translate([0, yb, 15]) { piece("box", "printed plastic", "#f5f2ea") difference() { slab(bw, bl, bh - wall, 14); translate([0, 0, wall]) slab(bw - 2*wall, bl - 2*wall, bh, 12); }
      piece("lid", "printed plastic", "#2b3a55") translate([0, 0, bh - wall]) difference() { union() { slab(bw, bl, wall, 14); translate([0, 0, -4]) difference() { slab(bw - 2*wall - 0.4, bl - 2*wall - 0.4, 5, 12); translate([0, 0, -1]) slab(bw - 4*wall, bl - 4*wall, 9, 10); } } translate([0, -24, 0]) cube([88, 54, 9], center = true); }
      piece("display", "bought", "#dbe8cf") translate([0, -24, bh - 3.6]) difference() { cube([88, 54, 7.2], center = true); translate([0, 13, 2.4]) rotate(180) linear_extrude(3) { text("72", size = 26, halign = "center"); } }
      for (s = [-1, 0, 1]) piece(s == 0 ? "button" : "knob", "bought", s == 0 ? "#ffc53d" : "#ff7a3d") translate([s*34, 38, bh]) { translate([0, 0, -9]) cylinder(d = 7, h = 9.4); translate([0, 0, -12]) cylinder(d = 16, h = 9.6); cylinder(d = 21, h = s == 0 ? 4 : 13); }
      piece("microcontroller board", "bought", "#1f6f4a") translate([-22, 6, wall + 5]) cube([54, 70, 10], center = true);
      piece("battery box", "bought", "#26282c") translate([32, 10, wall + 8]) cube([31, 58, 16], center = true);
      piece("buzzer", "bought", "#26282c") translate([32, -46, wall]) cylinder(d = 12, h = 9);
      piece("headphone socket", "bought", "#8a8d90") translate([bw/2 - 5, -40, 26]) cube([12, 12, 12], center = true); }
    piece("grip", "rubber", "#26282c") translate([0, L - grip + 24, 14]) rotate([-14, 0, 0]) { hull() { cylinder(d = 34, h = 2); translate([0, 0, 108]) cylinder(d = 38, h = 1); } translate([0, 0, 109]) cylinder(d1 = 38, d2 = 26, h = 8); }
    piece("arm rest", "printed plastic", "#ff7a3d") translate([0, L - 56, 0]) rotate([-90, 0, 0]) linear_extrude(96, center = true) difference() { union() { translate([0, -15 - arm*0.55]) circle(d = arm + 8, $fn = 48); translate([0, -8]) square([46, 22], center = true); } translate([0, -15 - arm*0.55]) circle(d = arm, $fn = 48); translate([-200, -400 - arm*0.55 + 6]) square([400, 385]); circle(d = 30); }
  }
}
