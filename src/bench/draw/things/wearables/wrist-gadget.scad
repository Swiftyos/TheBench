// Wrist gadget
// also: wrist computer, wrist display, bracelet gadget, wrist band device, arm gadget
// A small case on a strap round the wrist, with a display, a button on each side and a battery under the board.
place("body");
width = 44;       // how wide the case is, along the arm
length = 50;      // how long the case is, round the arm
thick = 15;       // how thick the case is
wall = 2;         // how thick the walls are
wrist = 60;       // how thick the wrist is
strap = 24;       // how wide the strap is
turn = 38;        // how far it's turned towards you, degrees
w = max(width, 38); l = max(length, 44); t = max(thick, 14); band = 2.4; r = wrist/2; k = 0.82; top = r*k;
module slab(w, d, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(d/2 - c)]) circle(r = c, $fn = 32);
module loop(o) hull() { scale([1, k]) circle(r = r + o, $fn = 60); translate([0, top - 0.5]) square([l - 14 + 2*o, 1], center = true); }
module round_arm(from, to, wide) rotate([90, 0, 90]) linear_extrude(wide, center = true) difference() { loop(to); loop(from); translate([-l, top]) square([2*l, l]); }
translate([0, 0, top + band]) rotate([turn, 0, 0]) {
  piece("strap", "rubber", "#2b2e33") round_arm(0, band, strap);
  piece("buckle", "bought", "#c3c8cc") difference() { intersection() { round_arm(-1.2, band + 1.6, strap + 5); translate([0, 0, -top]) cube([99, 15, 20], center = true); } round_arm(0, band, strap); translate([0, 0, -top - band - 5]) cube([strap - 4, 8, 10], center = true); }
  translate([0, 0, top + wall]) {
    piece("back", "printed plastic", "#2b3a55") translate([0, 0, -wall]) slab(w, l, wall, 10);
    piece("case", "printed plastic", "#e9e6df") { slab(w, l, t, 10); fillet(4, "top"); shell(wall, open = "bottom"); cut("wall", "top") square([w - 13, w - 13], center = true); }
    piece("display", "bought", "#1d4a68") translate([0, 0, t - wall - 1.5]) cube([w - 10, w - 10, 3], center = true);
    piece("microcontroller board", "bought", "#1f6f4a") translate([0, 0, t - wall - 3 - 2]) cube([21, 21, 4], center = true);
    piece("battery pack", "bought", "#3d6fb5") translate([0, 0, 2]) cube([28, 34, 4], center = true);
    for (s = [-1, 1]) piece("button", "bought", "#ff7a3d") translate([s*(w/2 + 0.5), 0, t*0.5]) cube([6, 11, 4.6], center = true);
  }
}
