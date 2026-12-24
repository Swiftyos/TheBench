// Magazine rack
// also: newspaper rack, magazine holder, magazine stand, newspaper holder
// Two slatted sides that slope outwards, a board down the middle, and a round bar on top to carry it by.
place("floor");
width = 420;      // how wide it is
height = 300;     // how high the sides are
splay = 18;       // how far the sides slope out, degrees
base = 150;       // how deep the base is
slats = 4;        // how many slats there are on each side
board = 18;       // how thick the ends are
magazines = 3;    // how many magazines there are on each side
holds(8, "a year of magazines", "base board");
in = width - 2*board; hy = base/2; ty = hy + height*tan(splay); foot = 30; tall = height + 110; strip = 9; pitch = (height/cos(splay) - foot - 10)/slats; cols = ["#d1495b", "#3a8fb7", "#edae49", "#66a182", "#f4f1ea", "#8f5aa0"];
for (s = [-1, 1]) piece("end", "plywood", "#d9a866") translate([s*(width - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { union() { polygon([[-hy, 0], [hy, 0], [ty, height], [40, height], [-40, height], [-ty, height]]); hull() { translate([-70, height - 1]) square([140, 1]); translate([0, tall - 25]) circle(d = 54); } } hull() for (e = [-1, 1]) translate([e*(hy - 45), -6]) circle(d = 32); }
piece("base board", "plywood", "#d9a866") translate([0, 0, foot]) cube([in, base + 2*(foot - 9)*tan(splay) - 14, board], center = true);
piece("middle board", "plywood", "#d9a866") translate([0, 0, (foot + 9 + height*0.92)/2]) cube([in, 9, height*0.92 - foot - 9], center = true);
piece("carrying bar", "wood", "#8f5a30") translate([0, 0, tall - 25]) rotate([0, 90, 0]) cylinder(d = 25, h = width + 16, center = true);
for (s = [-1, 1]) translate([0, s*hy, 0]) rotate([-s*splay, 0, 0]) {
  for (i = [0 : slats - 1]) piece("slat", "wood", i % 2 ? "#5a9e8f" : "#4f8b7e") translate([0, -s*strip/2, foot + 14 + (i + 0.5)*pitch]) cube([in, strip, pitch*0.7], center = true);
  for (i = [0 : magazines - 1]) piece("loose magazine", "paper", cols[(i*2 + (s > 0 ? 1 : 0)) % 6]) translate([(i - (magazines - 1)/2)*34, -s*(strip + 4 + i*9), foot + 20 + 140]) cube([210, 6, 280], center = true);
}
