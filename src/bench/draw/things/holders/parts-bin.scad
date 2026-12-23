// Parts bin
// also: stacking bin, storage bin, open front bin, pick bin, hardware bin
// Plastic bins with a low front you can reach into. They stack, and the sloping front of each stays open.
place("desk");
bins = 3;         // how many bins there are
width = 150;      // how wide each bin is
depth = 200;      // how deep each bin is
height = 100;     // how high each bin is
wall = 3;         // how thick the walls are
front = 45;       // how high the front is
holds(2, "nuts and bolts", "bin");
w = wall; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182"];
module outline(g, top) polygon([[-depth/2 + g + 14, g], [depth/2 - g, g], [depth/2 - g, height + top], [-depth*0.18, height + top], [-depth/2 + g, front + top*3], [-depth/2 + g, front*0.62]]);
for (i = [0 : bins - 1]) translate([0, 0, i*(height + 0.2)]) {
  piece("bin", "printed plastic", cols[i % 4]) {
    difference() { rotate([90, 0, 90]) linear_extrude(width, center = true) outline(0, 0); rotate([90, 0, 90]) linear_extrude(width - 2*w, center = true) outline(w, 20); translate([0, -depth/2 - 1, front]) translate([-width/2 + w, 0, 0]) cube([width - 2*w, 60, height]); }
    for (s = [-1, 1]) translate([s*(width/2 - 5), depth*0.16, height - 2]) cube([10, depth*0.62, 4], center = true);
    translate([0, depth/2 - 5, height - 2]) cube([width, 10, 4], center = true);
  }
  piece("label", "paper", "#fbf7ea") translate([0, -depth/2 - 0.5, front*0.78]) cube([width*0.62, 1, front*0.36], center = true);
}
