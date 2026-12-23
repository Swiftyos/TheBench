// Jigsaw puzzle
// also: wooden jigsaw, picture puzzle, jigsaw, floor puzzle
// Pieces of thin plywood with knobs and hollows, so that each one fits in only one place in the tray. One piece still has to go in.
place("desk");
columns = 4;      // how many pieces there are in a row
rows = 3;         // how many rows there are
size = 60;        // how wide the pieces are
thick = 6;        // how thick the pieces are
rim = 20;         // how wide the rim is
W = columns*size; D = rows*size; colours = ["#e4372e", "#f2b632", "#2f9e5a", "#2f7fd0"];
function across(i, j) = (i*3 + j*5 + i*j) % 2 == 0 ? 1 : -1;   // which of two neighbours has the knob
function up(i, j) = (i + j*3 + i*j) % 2 == 0 ? 1 : -1;
module knob(at, turn) translate(at*size/2) rotate(turn) { translate([size*0.14, 0]) circle(d = size*0.27); translate([size*0.02, 0]) square([size*0.16, size*0.15], center = true); }
module knobs(i, j, s) {   // s is 1 for the knobs a piece has, and -1 for the hollows cut in it
  if (i < columns - 1 && across(i, j) == s) knob([1, 0], s > 0 ? 0 : 180);
  if (i > 0 && across(i - 1, j) == -s) knob([-1, 0], s > 0 ? 180 : 0);
  if (j < rows - 1 && up(i, j) == s) knob([0, 1], s*90);
  if (j > 0 && up(i, j - 1) == -s) knob([0, -1], -s*90);
}
module one(i, j) piece("puzzle piece", "plywood", colours[(i + 2*j) % 4]) linear_extrude(thick) offset(-0.15) difference() { union() { square(size, center = true); knobs(i, j, 1); } knobs(i, j, -1); }
piece("tray bottom", "plywood", "#e9d3a6") translate([-W/2 - rim, -D/2 - rim, 0]) cube([W + 2*rim, D + 2*rim, 3]);
for (s = [-1, 1]) piece("long rim", "plywood", "#c79f68") translate([0, s*(D/2 + rim/2 + 0.2), 3 + thick/2]) cube([W + 2*rim, rim - 0.4, thick], center = true);
for (s = [-1, 1]) piece("short rim", "plywood", "#c79f68") translate([s*(W/2 + rim/2 + 0.2), 0, 3 + thick/2]) cube([rim - 0.4, D, thick], center = true);
missing = [floor(columns/2), 1];
for (i = [0 : columns - 1], j = [0 : rows - 1]) if ([i, j] != missing) translate([(i + 0.5)*size - W/2, (j + 0.5)*size - D/2, 3]) one(i, j);
translate([-W/2 + size*0.45, -D/2 + size*0.1, 3 + thick]) rotate(24) one(missing[0], missing[1]);
