// Gadget with two knobs
// also: two-knob gadget, control unit, mystery gadget, contraption, thingamajig, tuner, adjustable gadget, knob box, machine nobody has a name for
// One knob picks what it does, and the other sets how much. The display shows both, and the little light says it's working.
place("desk");
width = 150;      // how wide it is
height = 108;     // how high it is
depth = 66;       // how deep it is
wall = 2.4;       // how thick the walls are
corner = 17;      // how round the corners are
screen = 106;     // how wide the display is
knob = 34;        // how big the knobs are
sh = screen*0.4; w = max(width, screen + 30, 2*knob + 56); h = max(height, sh + knob + 40); d = max(depth, 56); foot = 5; f = -d/2; zd = h - sh/2 - 15; zk = knob/2 + 13; xk = w/2 - knob/2 - 22;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
translate([0, 0, foot]) {
  piece("case", "printed plastic", "#2f8f8b") {
    block(w, h, d, corner); fillet(6, "front"); shell(wall, open = "back");
    cut("wall", "front") translate([0, zd]) square([screen - 3, sh - 3], center = true);
    cut("wall", "left, right") for (i = [-2 : 2]) translate([i*7, h*0.6]) square([3, h*0.36], center = true);
  }
  piece("back", "printed plastic", "#f1ece0") translate([0, d/2 - 1.6, wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, 3.2, corner - wall - 0.2);
  piece("display", "bought", "#dbe8cf") front(0, zd) translate([0, 0, -wall]) difference() { translate([0, 0, -2.5]) cube([screen, sh, 5], center = true); translate([0, 0, -1]) linear_extrude(4) { translate([-screen*0.41, -sh*0.2]) text("42", size = sh*0.44); for (i = [0 : 5]) translate([screen*(0.02 + i*0.07), -sh*0.2]) square([screen*0.045, sh*(0.12 + i*0.075)]); } }
  for (s = [-1, 1]) piece("knob", "bought", s < 0 ? "#ff7a3d" : "#ffc53d") front(s*xk, zk) { difference() { cylinder(d1 = knob, d2 = knob - 4, h = 18, $fn = 40); rotate(s*40) translate([0, knob*0.3, 18]) cube([3, knob*0.34, 4], center = true); } translate([0, 0, -wall - 1]) cylinder(d = 7, h = wall + 2); translate([0, 0, -wall - 10]) cylinder(d = 17, h = 10); }
  piece("LED", "bought", "#7be07b") front(0, zk) { translate([0, 0, -8]) cylinder(d = 8, h = 8); sphere(d = 8); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 3.2 - 7, h*0.5]) cube([70, 14, 54], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([w*0.32, d/2 - 4, h*0.22]) cube([9, 10, 5], center = true);
}
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - corner - 6), y*(d/2 - 14), 0]) cylinder(d1 = 12, d2 = 16, h = foot);
