// Sound level meter
// also: noise meter, decibel meter, loudness meter, sound meter
// The microphone sits in the foam ball, so the wind doesn't fool it. The number shows how loud it is, and the lights climb from green to red.
place("hand");
length = 150;     // how long the body is
width = 66;       // how wide the body is
thickness = 32;   // how thick the body is
wall = 2.4;       // how thick the case is
ball = 52;        // how big the foam ball is
held = 48;        // how far it's tipped towards you, degrees
L = max(length, 138); w = max(width, 62); t = max(thickness, 30); neck = 26;
module body(h) linear_extrude(h) hull() { for (s = [-1, 1]) { translate([s*(w/2 - 12), -L/2 + 12]) circle(r = 12, $fn = 32); translate([s*(w/2 - 14), L*0.2]) circle(r = 14, $fn = 32); } translate([0, L/2 - 11]) circle(r = 11, $fn = 32); }
rotate([held, 0, 0]) {
  piece("case", "printed plastic", "#ffc53d") translate([0, 0, wall]) { body(t - wall); fillet(6, "top"); shell(wall, open = "bottom"); cut("wall", "top") translate([0, L*0.13]) square([w*0.62, 30], center = true); }
  piece("back", "printed plastic", "#2b3a55") { body(wall); fillet(1.8, "bottom"); }
  piece("display", "bought", "#dbe8cf") difference() { translate([0, L*0.13, t - wall - 2.5]) cube([w*0.7, 36, 5], center = true); translate([0, L*0.13 - 8, t - wall - 1.3]) linear_extrude(4) text("72", size = 19, halign = "center"); }
  c = ["#5ed66a", "#5ed66a", "#ffe04a", "#ff9a3d", "#ff4a3d"];
  for (i = [0 : 4]) piece("LED", "bought", c[i]) translate([(i - 2)*9, -L*0.07, t]) { translate([0, 0, -8]) cylinder(d = 5, h = 8); sphere(d = 5); }
  for (s = [-1, 1]) piece("button", "bought", s < 0 ? "#2b3a55" : "#ff5a3d") translate([s*13, -L*0.2, t]) { translate([0, 0, -9]) cylinder(d = 12, h = 12); cylinder(d = 16, h = 1.4); }
  piece("neck", "bought", "#b9bec5") translate([0, L/2 - 6, t/2]) rotate([-90, 0, 0]) { cylinder(d = 14, h = neck); }
  piece("microphone", "bought", "#8a8d90") translate([0, L/2 - 6 + neck, t/2]) rotate([-90, 0, 0]) cylinder(d = 12, h = 14);
  piece("foam ball", "foam", "#2b2e33") translate([0, L/2 - 4 + neck + ball*0.32, t/2]) difference() { sphere(d = ball); translate([0, -ball*0.32 + 5, 0]) rotate([90, 0, 0]) cylinder(d = 12, h = 14, center = true); translate([0, -ball*0.32 - 12, 0]) rotate([90, 0, 0]) cylinder(d = 14, h = 21, center = true); }
  piece("battery box", "bought", "#26282c") translate([0, -L*0.27, wall + 8]) cube([31, 58, 16], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, L*0.17, wall + 4]) cube([21, 51, 8], center = true);
  piece("power switch", "bought", "#c8372d") translate([-w/2, -L*0.02, t*0.5]) { cube([12, 14, 8], center = true); translate([-6, 2, 0]) cube([3, 6, 5], center = true); }
}
