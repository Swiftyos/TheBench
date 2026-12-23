// Game controller
// also: gamepad, joypad, wireless controller, control pad, game pad
// Two thumbsticks, a cross and four coloured buttons fall right under your thumbs. The board inside sends every push to the game by radio.
place("hand");
width = 154;      // how wide it is
length = 104;     // how long it is from front to back
thickness = 42;   // how thick it is
wall = 2.4;       // how thick the case is
stick = 19;       // how big the thumbsticks are
held = 46;        // how far it's tipped towards you, degrees
w = max(width, 144); L = max(length, 98); t = max(thickness, 38); xl = w/2 - 31; yt = L*0.2; k = t/60;
module form(o) scale([1, 1, k]) { hull() for (s = [-1, 1]) { translate([s*xl, yt, 0]) sphere(r = 30 + o, $fn = 36); translate([s*xl*0.4, yt + 3, 0]) sphere(r = 27 + o, $fn = 36); }
  for (s = [-1, 1]) hull() { translate([s*xl, yt - 2, 0]) sphere(r = 29 + o, $fn = 32); translate([s*(w/2 - 19), -L/2 + 18, -6]) sphere(r = 18 + o, $fn = 32); } }
module half(up) translate([0, 0, up*100]) cube([3*w, 3*L, 200], center = true);
function top(x, y) = t*0.44;
rotate([held, 0, 0]) {
  piece("top case", "printed plastic", "#f5f2ea") difference() { intersection() { form(0); half(1); } form(-wall/k*0.8); }
  piece("bottom case", "printed plastic", "#2b3a55") difference() { intersection() { form(0); half(-1); } form(-wall/k*0.8); }
  for (p = [[-xl, yt + 6], [xl*0.42, -L*0.1]]) piece("thumbstick", "bought", "#26282c") translate([p[0], p[1], t*0.38]) { difference() { cylinder(d = stick + 9, h = t*0.11); translate([0, 0, 1.4]) cylinder(d = stick + 5, h = 20); } translate([0, 0, -11]) cube([18, 18, 22], center = true); cylinder(d = 8, h = 11); translate([0, 0, 11]) difference() { cylinder(d1 = stick - 3, d2 = stick, h = 5); translate([0, 0, 10.4]) sphere(d = stick*0.9); } }
  piece("direction button", "bought", "#26282c") translate([-xl*0.42, -L*0.1, t*0.44]) { difference() { union() { cube([24, 8.4, 7], center = true); cube([8.4, 24, 7], center = true); } translate([0, 0, 4]) sphere(d = 7); } translate([0, 0, -6]) cube([14, 14, 8], center = true); }
  for (i = [0 : 3]) piece("button", "bought", ["#e4372e", "#ffd23d", "#3f8fe8", "#5ec46a"][i]) translate([xl, yt + 6, t*0.4]) rotate(i*90) translate([11, 0, 0]) { translate([0, 0, -7]) cylinder(d = 10, h = 12); translate([0, 0, 5]) scale([1, 1, 0.2]) sphere(d = 10); }
  for (s = [-1, 1]) piece("menu button", "bought", "#ff7a3d") translate([s*10, yt + 8, t*0.42]) { translate([0, 0, -5]) cylinder(d = 5, h = 8); translate([0, 0, 2.4]) cube([9, 5, 2], center = true); }
  piece("LED", "bought", "#7fd6ff") translate([0, yt + 20, t*0.4]) { translate([0, 0, -6]) cylinder(d = 5, h = 8); translate([0, 0, 2]) sphere(d = 5); }
  for (s = [-1, 1]) piece("trigger button", "bought", "#26282c") translate([s*xl*0.94, yt + 28, t*0.02]) hull() { translate([0, 0, t*0.2]) cube([34, 7, 5], center = true); translate([0, 6, 0]) cube([28, 6, 5], center = true); translate([0, -5, 0]) cube([28, 6, 9], center = true); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, yt - 4, -t*0.44 + wall + 4.6]) cube([51, 21, 8], center = true);
  piece("battery pack", "bought", "#3d6fb5") translate([0, yt + 1, -t*0.44 + wall + 14]) cube([52, 34, 10], center = true);
  for (s = [-1, 1]) piece("vibration motor", "bought", "#b9bec5") translate([s*(w/2 - 21), -L*0.24, -t*0.08]) rotate([90, 0, 0]) cylinder(d = 15, h = 20, center = true);
}
