// Shoe rack
// also: shoe shelf, shoe stand, shoe storage, boot rack, hallway shoe rack
// Slatted shelves that slope down to the front, so shoes sit with their toes low and the dirt falls through.
place("floor");
width = 760;      // how wide it is
depth = 300;      // how deep it is
shelves = 3;      // how many shelves there are
gap = 180;        // how far apart the shelves are
slats = 4;        // how many slats there are in each shelf
slope = 12;       // how far the shelves slope, degrees
holds(15, "eight pairs of shoes", "slat");
board = 18; leg = 44; low = 90; height = low + shelves*gap + 40; in = width - 2*board; run = depth - 40; pitch = run/slats;
for (s = [-1, 1]) {
  for (y = [-1, 1]) piece("upright", "wood", "#e2b877") translate([s*(width - board)/2, y*(depth - leg)/2, height/2]) cube([board, leg, height], center = true);
  piece("top end", "wood", "#e2b877") translate([s*(width/2 - board - 9), 0, height - 40]) cube([18, depth, 44], center = true);
  for (i = [0 : shelves - 1]) piece("shelf bearer", "wood", "#c08a4d") translate([s*(width/2 - board - 9), 0, low + i*gap]) rotate([slope, 0, 0]) cube([18, depth + 6, 30], center = true);
}
for (i = [0 : shelves - 1]) translate([0, 0, low + i*gap]) rotate([slope, 0, 0]) {
  for (k = [0 : slats - 1]) piece("slat", "wood", k % 2 ? "#5a9e8f" : "#6db3a3") translate([0, (k - (slats - 1)/2)*pitch, 15 + 9]) cube([in - 1, pitch*0.62, 18], center = true);
  piece("heel stop", "wood", "#c08a4d") translate([0, -depth/2 - 3 + 9, 15 + 18 + 9]) cube([in - 1, 18, 18], center = true);
}
piece("top shelf", "wood", "#e2b877") translate([0, 0, height + 9]) linear_extrude(18, center = true) offset(6) square([width + 10, depth + 10], center = true);
