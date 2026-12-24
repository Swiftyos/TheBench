// Computer mouse
// also: mouse, wireless mouse, PC mouse, gaming mouse
// It slides on small smooth feet while a light sensor underneath watches the table go by. Two buttons and a wheel sit under your fingers.
place("desk");
length = 118;     // how long it is
width = 66;       // how wide it is
height = 41;      // how high the hump is
wall = 2.4;       // how thick the shell is
wheel = 24;       // how big the wheel is
feet = 1.5;       // how thick the feet are
L = max(length, 104); w = max(width, 60); h = max(height, 37); yb = -L*0.06; by = 6;
module outline(o) hull() { for (s = [-1, 1]) { translate([s*(w/2 - 17), -L/2 + 17]) circle(r = 17 + o, $fn = 32); translate([s*(w/2 - 24), L/2 - 26]) circle(r = 24 + o, $fn = 32); } }
module body(o) hull() { linear_extrude(by) outline(o); translate([0, L*0.1, h*0.44]) scale([(w/2 - 3 + o)/40, (L*0.4 + o)/40, (h*0.56 + o)/40]) sphere(r = 40, $fn = 40); translate([0, -L/2 + 24, h*0.34]) scale([(w/2 - 6 + o)/20, (20 + o)/20, (h*0.2 + o)/20]) sphere(r = 20, $fn = 40); }
module shell() difference() { body(0); body(-wall); translate([0, 0, -1]) cube([400, 400, 2*by + 2], center = true); translate([0, -L*0.29, h*0.72]) cube([9, wheel + 8, 60], center = true); }
module lids(g) { translate([-100, -300, by]) cube([200, 300 + yb - g, 200]); }
translate([0, 0, feet]) {
  piece("shell", "printed plastic", "#f5f2ea") difference() { shell(); lids(0); }
  for (s = [-1, 1]) piece("mouse button", "printed plastic", s < 0 ? "#ff7a3d" : "#f5f2ea") difference() { intersection() { shell(); lids(0.6); translate([s*50 + s*0.5, 0, 0]) cube([100, 400, 400], center = true); } }
  piece("base", "printed plastic", "#2b3a55") difference() { union() { linear_extrude(2.4) outline(0); translate([0, 0, 2.4]) linear_extrude(by - 2.4) difference() { outline(0); outline(-wall); } } translate([0, 0, -1]) cylinder(d = 11, h = 9); }
  turns([0, -L*0.29, h*0.5], [1, 0, 0]) piece("wheel", "rubber", "#2b2e33") translate([0, -L*0.29, h*0.5]) rotate([0, 90, 0]) { difference() { cylinder(d = wheel, h = 7, center = true, $fn = 40); for (a = [0 : 20 : 340]) rotate(a) translate([wheel/2, 0, 0]) cylinder(d = 1.6, h = 9, center = true); } cylinder(d = 4, h = 19, center = true); }
  for (s = [-1, 1]) piece("wheel holder", "bought", "#8a8d90") translate([s*7.4, -L*0.29, 2.4]) difference() { translate([-2, -6, 0]) cube([4, 12, h*0.5 + 2]); translate([0, 0, h*0.5 - 2.4]) rotate([0, 90, 0]) cylinder(d = 4, h = 9, center = true); }
  for (s = [-1, 1]) piece("switch", "bought", "#26282c") translate([s*17, -L*0.3, 2.4 + 7]) cube([7, 13, 14], center = true);
  piece("light sensor", "bought", "#ff4a3d") translate([0, 0, 0.6]) { cylinder(d = 11, h = 1.8); translate([0, 0, 1.8 + 3]) cube([20, 14, 6], center = true); }
  piece("battery", "bought", "#3d6fb5") translate([0, L*0.27, 2.4 + 7.25]) rotate([0, 90, 0]) cylinder(d = 14.5, h = min(50, w - 14), center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, L*0.12, 2.4 + 2]) cube([44, 12, 4], center = true);
}
for (y = [-1, 1]) piece("foot", "plastic", "#c3c8cc") translate([0, y*(L/2 - 14), feet/2]) cube([30, 8, feet], center = true);
