// Handheld gadget
// also: hand-held device, pocket gadget, portable tester, hand-held meter, portable gadget
// A gadget for one hand: a display to look at, three buttons under the thumb, and batteries behind a door in the back.
place("hand");
length = 150;     // how long it is
width = 74;       // how wide it is
thick = 27;       // how thick it is
wall = 2.4;       // how thick the walls are
corner = 15;      // how round the corners are
screen = 54;      // how wide the display is
held = 48;        // how far it's tipped towards you, degrees
w = max(width, screen + 12, 66); l = max(length, 62 + screen*0.75 + 26); t = max(thick, 25); ys = l/2 - screen*0.375 - 12; yb = l/2 - screen*0.75 - 30; b = 3.2;
module slab(w, d, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(d/2 - c)]) circle(r = c, $fn = 32);
rotate([held, 0, 0]) {
  piece("case", "printed plastic", "#f3efe6") {
    slab(w, l, t, corner); fillet(5, "top"); shell(wall, open = "bottom");
    cut("wall", "top") translate([0, ys]) square([screen - 3, screen*0.75 - 3], center = true);
    cut("wall", "top") for (i = [-3 : 3]) translate([i*5, -l/2 + 14]) square([2.4, 12], center = true);
  }
  piece("back", "printed plastic", "#2b3a55") { translate([0, 0, -b]) slab(w, l, b, corner); fillet(2.4, "bottom"); cut() translate([0, -l/2 + 42, 0]) cube([46, 62, 20], center = true); }
  piece("battery door", "printed plastic", "#ff7a3d") translate([0, -l/2 + 42, -b/2]) difference() { cube([45.4, 61.4, b], center = true); for (i = [0 : 2]) translate([0, 18 + i*4, -b/2]) cube([18, 1.6, 1.6], center = true); }
  piece("battery box", "bought", "#26282c") translate([0, -l/2 + 42, 8]) cube([31, 58, 16], center = true);
  piece("display", "bought", "#1d4a68") translate([0, ys, t - wall - 2]) cube([screen, screen*0.75, 4], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, ys, 4]) cube([51, 21, 8], center = true);
  for (i = [-1 : 1]) piece("button", "bought", i == 0 ? "#ff7a3d" : "#2b3a55") translate([i*w*0.27, yb, t - wall - 7]) { cylinder(d = i == 0 ? 14 : 11, h = 7 + wall + 3); cube([12, 12, 7], center = true); }
  piece("LED", "bought", "#7be07b") translate([w*0.27, yb + 14, t - 7]) { cylinder(d = 4, h = 7); translate([0, 0, 7]) sphere(d = 4); }
  piece("power switch", "bought", "#c8372d") translate([w/2 - wall/2 - 2, l*0.2, t/2]) { cube([wall + 8, 14, 7], center = true); translate([wall/2 + 4, 2, 0]) cube([4, 5, 4], center = true); }
}
