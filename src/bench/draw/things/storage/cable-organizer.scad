// Cable organizer
// also: cable holder, cord organizer, charging cable holder, cable tidy, cord keeper
// A block of oak that sits at the edge of the desk. Cables click down into its slots, and their plugs stay where you can reach them.
place("desk");
cables = 4;       // how many cables there are
pitch = 34;       // how far apart the cables are
depth = 52;       // how deep the block is
high = 27;        // how high the block is
hole = 7;         // how big the holes are
slot = 4;         // how wide the slots are
holds(0.5, "cables", "block");
width = cables*pitch + 20; cols = ["#d1495b", "#f4f4f0", "#3a8fb7", "#edae49", "#66a182"]; zc = high*0.58; d = hole - 1.2;
piece("block", "hardwood", "#c98f52") difference() {
  rotate([90, 0, 90]) linear_extrude(width, center = true) offset(7) offset(-7) polygon([[-depth/2, 0], [depth/2, 0], [depth/2, high], [-depth/2, high]]);
  for (i = [0 : cables - 1]) translate([(i - (cables - 1)/2)*pitch, 0, 0]) { translate([0, 0, zc]) rotate([90, 0, 0]) cylinder(d = hole, h = depth + 2, center = true); translate([-slot/2, -depth/2 - 1, zc]) cube([slot, depth + 2, high]); translate([0, 0, high + 0.5]) rotate([0, 45, 0]) cube([slot*1.8, depth + 2, slot*1.8], center = true); }
}
piece("rubber pad", "rubber", "#33383d") translate([0, 0, -1.9]) linear_extrude(2) offset(5) square([width - 26, depth - 26], center = true);
for (i = [0 : cables - 1]) translate([(i - (cables - 1)/2)*pitch, 0, 0]) { p = [[0, -depth/2 - 16, zc - 0.6], [0, depth/2 + 6, zc - 0.6], [0, depth/2 + 20, zc - 5], [(i - 1.5)*4, depth/2 + 34, d/2 - 1.8], [(i - 1.5)*14, depth/2 + 80, d/2 - 1.8]];
  piece("cable", "bought", cols[i % 5]) for (k = [0 : len(p) - 2]) hull() { translate(p[k]) sphere(d = d, $fn = 16); translate(p[k + 1]) sphere(d = d, $fn = 16); }
  piece("plug", "bought", i % 5 == 1 ? "#d9dcd8" : "#33383d") translate([0, -depth/2 - 14, zc - 0.6]) rotate([90, 0, 0]) { cylinder(d1 = 7, d2 = 9, h = 8); translate([0, 0, 8]) linear_extrude(20) offset(2) square([9, 4], center = true); }
  piece("plug tip", "bought", "#c3cbd0") translate([0, -depth/2 - 42 - 4, zc - 0.6]) cube([9, 9, 3.4], center = true); }
