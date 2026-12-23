// Chisel
// also: wood chisel, bench chisel, carpenter's chisel, joiner's chisel
// A strip of hard steel with one sharp end, for cutting joints in wood. The ring round the end of the handle stops it splitting when it's hit.
place("hand");
length = 270;     // how long it is
wide = 25;        // how wide the blade is
blade = 115;      // how long the blade is
thick = 5;        // how thick the blade is
grip = 31;        // how thick the handle is
bevel = 28;       // how steep the sharp end is ground, degrees
yt = -length/2; yb = yt + blade; yh = yb + 26; H = length/2 - yh;
piece("blade", "steel", "#c6ccd2") {
  difference() { translate([-wide/2, yt, 0]) cube([wide, blade, thick]); translate([0, yt, 0]) rotate([bevel, 0, 0]) translate([-wide, -60, 0]) cube([2*wide, 90, 60]); for (s = [-1, 1]) translate([s*wide/2, 0, thick*0.45]) rotate([0, s*52, 0]) translate([-20, yt - 1, 0]) cube([40, blade + 2, 20]); }
  hull() { translate([-wide/2, yb - 0.5, 0]) cube([wide, 0.5, thick]); translate([0, yb + 16, thick/2]) rotate([-90, 0, 0]) cylinder(d = 10, h = 1); }
  translate([0, yb + 15, thick/2]) rotate([-90, 0, 0]) { cylinder(d = 10, h = 60); translate([0, 0, 7]) cylinder(d = grip*0.62, h = 4.05); }
}
translate([0, yh, thick/2]) rotate([-90, 0, 0]) {
  piece("ferrule", "brass", "#d9b34a") difference() { cylinder(d1 = grip*0.66, d2 = grip*0.72, h = 16); translate([0, 0, -1]) cylinder(d = grip*0.54, h = 30); }
  piece("handle", "hardwood", "#c9843f") rotate_extrude() polygon([[0, 0], [grip*0.27, 0], [grip*0.27, 16], [grip*0.38, 16], [grip*0.45, 26], [grip*0.49, H*0.42], [grip*0.5, H*0.6], [grip*0.45, H*0.8], [grip*0.42, H - 16], [grip*0.42, H - 5], [grip*0.34, H], [0, H]]);
  piece("steel ring", "steel", "#8d9298") translate([0, 0, H - 15]) difference() { cylinder(d = grip*0.84 + 5, h = 9); translate([0, 0, -1]) cylinder(d = grip*0.84, h = 20); }
}
