// Automatic pet feeder
// also: cat feeder, dog feeder, pet food dispenser, automatic cat feeder, timed feeder
// At the times you set, a motor turns a wheel with pockets under the hopper, and a helping of dry food slides down into the bowl.
place("floor");
width = 190;      // how wide it is
height = 390;     // how high it is
hopper = 140;     // how high the clear part is
bowl = 156;       // how wide the bowl is
paddles = 6;      // how many pockets there are in the wheel
wall = 3;         // how thick the walls are
w = max(width, 170); hh = max(hopper, 110); h = max(height, hh + 240); d = 172; b = min(bowl, w - 12); f = -20; yb = f + d; base = 14; zt = h - hh - 14; zw = zt - 62; r = 44; yw = f + 78; c = 26;
module slab(o, h, y0 = f, y1 = f + d) linear_extrude(h) hull() for (x = [-1, 1], y = [y0 + c, y1 - c]) translate([x*(w/2 - c), y]) circle(r = c + o, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
translate([0, -30, 0]) {
  piece("base", "printed plastic", "#2b3a55") difference() { slab(0, base, f - b + 18, yb); translate([0, f - b/2 + 4, 5]) cylinder(d = b - 14, h = 40, $fn = 48); translate([0, 0, -1]) linear_extrude(base - 4) hull() for (x = [-1, 1], y = [f + 40, yb - c]) translate([x*(w/2 - c), y]) circle(r = c - wall, $fn = 32); }
  piece("bowl", "bought", "#dfe3e6") translate([0, f - b/2 + 4, 5]) difference() { cylinder(d1 = b - 14, d2 = b, h = 44, $fn = 48); translate([0, 0, 3]) cylinder(d1 = b - 22, d2 = b - 5, h = 50, $fn = 48); }
  piece("dry food", "bought", "#a8683a") translate([0, f - b/2 + 4, 8]) { cylinder(d1 = b - 22, d2 = b - 14, h = 18, $fn = 32); for (i = [0 : 9]) rotate(i*137) translate([b*0.1 + i*b*0.025, 0, 19]) sphere(d = 13); }
  piece("body", "printed plastic", "#f5f2ea") difference() { translate([0, 0, base]) slab(0, zt - base); translate([0, 0, base - 1]) slab(-wall, zt + 9); front(0, 84) cube([84, 46, 20], center = true); front(0, zt - 48) cube([72, 34, 20], center = true); }
  piece("chute", "printed plastic", "#ff7a3d") difference() { hull() { translate([0, f - 16, 74]) cube([83.6, 1, 30], center = true); translate([0, yw - r - 6, zw - 28]) cube([83.6, 1, 56], center = true); } hull() { translate([0, f - 18, 77]) cube([77, 2, 32], center = true); translate([0, yw - r - 4, zw - 25]) cube([77, 6, 58], center = true); } }
  turns([0, yw, zw], [1, 0, 0]) piece("pocket wheel", "printed plastic", "#ffc53d") translate([0, yw, zw]) rotate([0, 90, 0]) { cylinder(d = 16, h = 84, center = true); for (i = [0 : paddles - 1]) rotate(i*360/paddles) translate([r/2, 0, 0]) cube([r - 1, 3, 84], center = true); }
  piece("wheel housing", "printed plastic", "#2b3a55") difference() { union() { translate([0, yw, zw]) rotate([0, 90, 0]) cylinder(d = 2*r + 6, h = 94, center = true, $fn = 40); translate([0, yw, (zw + zt)/2 + 1.5]) cube([94, 70, zt - zw + 3], center = true); } translate([0, yw, zw]) rotate([0, 90, 0]) cylinder(d = 2*r + 1, h = 85, center = true, $fn = 40); translate([0, yw, zt - 20]) cube([85, 60, 90], center = true); translate([0, yw - r, zw - 25]) cube([77, 60, 58], center = true); }
  piece("gear motor", "bought", "#ffd23d") translate([47 + 11, yw, zw]) { cube([22, 40, 64], center = true); rotate([0, 90, 0]) translate([0, 0, -22]) cylinder(d = 6, h = 14); }
  piece("funnel", "printed plastic", "#2b3a55") difference() { translate([0, 0, zt]) slab(0, 4); translate([0, yw, zt]) cube([85, 60, 30], center = true); }
  piece("hopper", "clear plastic", "#e8f6fb") difference() { translate([0, 0, zt + 4]) slab(0, hh); translate([0, 0, zt + 3]) slab(-wall, hh + 9); }
  piece("dry food", "bought", "#a8683a") translate([0, 0, zt + 4]) slab(-wall, hh*0.62);
  piece("lid", "printed plastic", "#ff7a3d") { translate([0, 0, zt + 4 + hh]) slab(0, 10); translate([0, f + d/2, zt + 14 + hh]) cylinder(d1 = 44, d2 = 38, h = 12); }
  piece("display", "bought", "#bfe6ff") front(0, zt - 48) difference() { translate([0, 0, -wall - 1]) cube([71.6, 33.6, 8], center = true); translate([0, -9, -1.2]) linear_extrude(4) text("7:30", size = 19, halign = "center"); }
  for (s = [-1, 0, 1]) piece("button", "bought", s == 0 ? "#ff7a3d" : "#2b3a55") front(s*24, zt - 80) { translate([0, 0, -9]) cylinder(d = 9, h = 11); cylinder(d = 13, h = 1.4); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-w/2 + wall + 7, yb - 60, 120]) cube([14, 54, 70], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([-w*0.2, yb - 5, base + 16]) cube([9, 11, 5], center = true);
}
