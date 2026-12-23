// Step stool
// also: kitchen steps, two step stool, kids step stool, bathroom step
// Two steps between a pair of sides cut like stairs. A hole in the top step makes it easy to carry.
place("floor");
width = 400;      // how wide it is
height = 440;     // how high the top step is
tread = 215;      // how deep each step is
board = 20;       // how thick the boards are
steps = 2;        // how many steps there are
holds(110, "a person", "step");
rise = height/steps; deep = steps*tread; inner = width - 2*board;
module side_() rotate([90, 0, 90]) linear_extrude(board) difference() {
  polygon([[-deep/2, 0], for (i = [0 : steps - 1], k = [0, 1]) [-deep/2 + (i + k)*tread, (i + 1)*rise - board], [deep/2, 0]]);
  hull() { translate([-deep*0.28, -1]) square([deep*0.56, 1]); translate([deep*0.05, rise*0.36]) scale([1.6, 1]) circle(d = min(rise, tread)*0.28); }
}
for (s = [-1, 1]) piece("side", "wood", "#f0e8d6") translate([s*(width - board)/2 - board/2, 0, 0]) side_();
for (i = [0 : steps - 1]) piece("step", "wood", "#e8973f") translate([0, -deep/2 + (i + 0.5)*tread - 8, (i + 1)*rise - board]) linear_extrude(board) difference() { offset(8) square([width + 24 - 16, tread + 4], center = true); if (i == steps - 1) hull() for (x = [-1, 1]) translate([x*42, 0]) circle(d = 32); }
for (i = [0 : steps - 1]) piece("riser", "wood", "#f0e8d6") translate([0, -deep/2 + i*tread + 30, (i + 0.5)*rise + (i ? 0 : 18) - board/2]) cube([inner, board, rise - board - (i ? 0 : 36)], center = true);
piece("back brace", "wood", "#f0e8d6") translate([0, deep/2 - 14, rise*0.9]) cube([inner, board, 90], center = true);
