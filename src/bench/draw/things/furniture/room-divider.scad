// Room divider
// also: folding screen, privacy screen, shoji screen, dressing screen, partition
// Light frames covered in paper and joined by hinges. Set in a zigzag it stands by itself, and it folds flat when it's not wanted.
place("floor");
panels = 4;       // how many panels there are
width = 450;      // how wide each panel is
height = 1650;    // how high it is
zigzag = 42;      // how far each panel is turned, degrees
rows = 5;         // how many rows of squares there are
frame = 44;       // how wide the frames are
t = 20; bar = 12; in = width - 2*frame; tall = height - 2*frame - 60; low = 60 + frame;
module panel() {
  for (x = [frame/2, width - frame/2]) piece("upright", "wood", "#5b3a21") translate([x, 0, height/2]) cube([frame, t, height], center = true);
  for (z = [60 + frame/2, height - frame/2]) piece("cross rail", "wood", "#5b3a21") translate([width/2, 0, z]) cube([in, t, frame], center = true);
  piece("paper", "paper", "#fbf6e6") translate([width/2, 2, low + tall/2]) cube([in, 1, tall], center = true);
  piece("upright bar", "wood", "#5b3a21") translate([width/2, -4, low + tall/2]) cube([bar, bar - 1, tall], center = true);
  for (i = [1 : rows - 1], s = [-1, 1]) if (rows > 1) piece("cross bar", "wood", "#5b3a21") translate([width/2 + s*(in + bar)/4, -4, low + i*tall/rows]) cube([(in - bar)/2, bar - 1, bar], center = true);
}
module chain(i) { panel(); if (i < panels) { s = i % 2 ? 1 : -1; translate([width, s*t/2, 0]) rotate(s*2*zigzag) opens([0, 0, 0], [0, 0, 1], by = s*(170 - 2*zigzag)) translate([0, -s*t/2, 0]) chain(i + 1); } }
translate([-panels*width*cos(zigzag)/2, width*sin(zigzag)/2, 0]) rotate(-zigzag) chain(1);
