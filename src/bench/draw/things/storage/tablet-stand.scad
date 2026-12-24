// Tablet stand
// also: tablet holder, e-reader stand, tablet dock, wooden tablet stand
// A heavy block of oak with a slot cut at an angle. The tablet drops into the slot, either way up, and a groove in front holds a pencil.
place("desk");
width = 230;      // how wide it is
depth = 100;      // how deep it is
thick = 40;       // how thick the block is
lean = 18;        // how far the tablet leans back, degrees
slot = 11;        // how wide the slot is
cut = 20;         // how deep the slot is
holds(1, "a tablet", "block");
tw = 255; th = 178; tt = 8; y0 = depth*0.04; zf = thick - cut;
piece("block", "hardwood", "#c98f52") difference() {
  intersection() { linear_extrude(thick) offset(22) square([width - 44, depth - 44], center = true); rotate([90, 0, 90]) linear_extrude(width + 2, center = true) offset(6) offset(-6) polygon([[-depth/2, 0], [depth/2, 0], [depth/2, thick], [-depth*0.12, thick], [-depth/2, thick*0.55]]); }
  translate([0, y0, zf]) rotate([-lean, 0, 0]) translate([0, -slot/2, 40]) cube([width + 10, slot, 80], center = true);
  translate([0, -depth*0.29, thick*0.86]) rotate([0, 90, 0]) cylinder(d = 13, h = width*0.72, center = true);
}
translate([0, y0, zf]) rotate([-lean, 0, 0]) translate([0, -tt/2 - 0.1, 0]) {
  piece("loose tablet", "bought", "#26292d") translate([0, 0, th/2]) rotate([90, 0, 0]) linear_extrude(tt, center = true) offset(12) square([tw - 24, th - 24], center = true);
  piece("picture on the screen", "bought", "#5fb0c9") translate([0, -tt/2 - 0.4, th/2]) cube([tw - 24, 0.8, th - 24], center = true);
}
piece("loose pencil", "bought", "#edae49") translate([0, -depth*0.29, thick*0.86 - 2.4]) rotate([0, 90, 0]) { cylinder(d = 7.6, h = width*0.55, center = true, $fn = 6); translate([0, 0, width*0.275]) cylinder(d1 = 7.6, d2 = 1, h = 14, $fn = 12); }
