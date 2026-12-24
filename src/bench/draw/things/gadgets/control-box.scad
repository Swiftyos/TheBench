// Control box
// also: relay box, automation box, pump controller, light controller, watering controller, heating controller, aquarium controller, garage door controller, timer box
// It switches things on and off for you, by the clock or when a sensor says so. Each light shows which one is on. For things that run on 24 volts or less.
place("wall");
width = 168;      // how wide the box is
height = 132;     // how high the box is
depth = 62;       // how deep the box is
wall = 3;         // how thick the walls are
corner = 8;       // how round the corners are
switches = 4;     // how many things it switches
relay = 19;       // how wide each relay is
w = max(width, switches*(relay + 9) + 34, 156); h = max(height, 126); d = max(depth, 48); f = -d/2; p = (w - 34)/switches; gl = 16;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
module at(i) translate([(i - (switches - 1)/2)*p, 0, 0]) children();
translate([0, 0, gl + 10]) {
  piece("case", "printed plastic", "#c3c8cc") difference() { union() { block(w, h, d, corner); for (s = [-1, 1]) translate([s*(w/2 + 5), d/2 - 2, h/2]) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { hull() { translate([s*2, 0]) circle(d = 18); translate([-s*6, 0]) square([2, 34], center = true); } translate([s*3, 0]) circle(d = 6); } } translate([0, -wall, wall]) block(w - 2*wall, h - 2*wall, d, corner - wall); }
  piece("lid", "printed plastic", "#2b3a55") difference() { union() { translate([0, f - 2, 0]) block(w, h, 4, corner); translate([0, f + 2, wall + 0.2]) difference() { block(w - 2*wall - 0.4, h - 2*wall - 0.4, 4, corner - wall); translate([0, 0, wall]) block(w - 4*wall, h - 4*wall, 9, corner - 2*wall + 1); } } front(-w*0.16, h*0.66) cube([77, 33, 30], center = true); }
  piece("display", "bought", "#bfe6ff") front(-w*0.16, h*0.66) difference() { translate([0, 0, 0]) cube([76.6, 32.6, 9], center = true); translate([0, -7, 3]) linear_extrude(4) text("ON 07:30", size = 10, halign = "center"); }
  for (i = [0 : 2]) piece("button", "bought", i == 1 ? "#ff7a3d" : "#f5f2ea") front(w/2 - 26, h*0.66 + (1 - i)*22) { translate([0, 0, -7]) cylinder(d = 11, h = 12); translate([0, 0, 4]) cylinder(d = 16, h = 3); }
  for (i = [0 : switches - 1]) at(i) { piece("LED", "bought", i%3 == 1 ? "#5a6b5e" : "#5ef07a") front(0, h*0.36) { translate([0, 0, -5]) cylinder(d = 7, h = 9); translate([0, 0, 4]) sphere(d = 7); }
    piece("number", "bought", "#f5f2ea") front(0, h*0.16) translate([0, 0, 4]) linear_extrude(1) text(str(i + 1), size = 13, halign = "center");
    piece("relay", "bought", "#3f7fd0") translate([0, d/2 - wall - 8, h*0.3]) cube([relay, 16, 28], center = true);
    piece("cable gland", "bought", "#26282c") { translate([0, 4, 0]) { translate([0, 0, -6]) cylinder(d = 20, h = 6, $fn = 6); translate([0, 0, -1]) cylinder(d = 13, h = 10); translate([0, 0, -gl]) cylinder(d1 = 12, d2 = 17, h = 11); } }
    piece("cable", "bought", "#33373d") translate([0, 4, -gl - 10]) cylinder(d = 7, h = 11); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.2, d/2 - wall - 7, h*0.7]) cube([70, 14, 54], center = true);
  piece("power socket", "bought", "#8a8d90") translate([w/2 - 26, d/2 - wall - 7, h - 8]) cube([14, 13, 17], center = true);
}
