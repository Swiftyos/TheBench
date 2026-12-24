// Marble launcher
// also: spring launcher, marble shooter, pinball plunger, marble cannon game
// Pull the red knob back and let go. The spring hits the marble, which runs up the curved ramp and flies into one of the cups. The harder you pull, the further it goes.
place("desk");
length = 520;     // how long the board is
width = 230;      // how wide the board is
marble = 25;      // how wide the marble is
ramp = 110;       // how high the ramp is
cups = 3;         // how many cups there are
cup = 100;        // how high the cups are
rod = 140;        // how long the plunger is
board = 18; z0 = board; bh = marble + 30; y0 = length/2 - 62; yr = y0 - 70; zc = z0 + 6 + marble/2; yh = y0 + rod*0.42 - rod; red = "#e8452f"; blue = "#2f7fc4"; gold = "#ffc93c"; pine = "#e2c08d"; cr = ramp*1.7; col = [red, gold, "#3f9a5a", blue, "#9a5ac0"]; edge = marble*0.7;
function up(o) = [for (i = [0 : 12]) [cr*sin(i*5) - o*sin(i*5), 6 + cr*(1 - cos(i*5)) + o*cos(i*5)]];
piece("board", "wood", pine) linear_extrude(board) offset(12) square([width - 24, length - 24], center = true);
piece("spring block", "wood", "#8a5a33") translate([0, y0, z0]) difference() { translate([-29, -30, 0]) cube([58, 60, bh]); translate([0, 0, 6 + marble/2]) rotate([90, 0, 0]) { translate([0, 0, -20]) cylinder(d = marble + 2, h = 100); cylinder(d = 9, h = 100, center = true); } }
slides([0, 1, 0], by = 28) {
  piece("plunger", "steel", "#c9ccd0") translate([0, y0 + rod*0.42, zc]) rotate([90, 0, 0]) cylinder(d = 8, h = rod);
  piece("knob", "bought", red) translate([0, y0 + rod*0.42 + 14, zc]) sphere(d = 36);
  piece("plunger head", "wood", red) translate([0, yh + 9, zc]) rotate([90, 0, 0]) cylinder(d = marble - 2, h = 12);
}
piece("spring", "bought", "#8d9298") translate([0, y0 + 19, zc]) rotate([90, 0, 0]) linear_extrude(y0 + 10 - yh, twist = -360*7) translate([8.5, 0]) circle(d = 2.4, $fn = 8);
piece("ramp", "plywood", blue) translate([0, yr, z0]) rotate([90, 0, -90]) linear_extrude(54, center = true) polygon(concat([[-34, 0], [-34, 6]], up(0), [[cr*sin(60) + 12, 0]]));
for (s = [-1, 1]) piece("ramp side", "plywood", gold) translate([s*30, yr, z0]) rotate([90, 0, -90]) linear_extrude(6, center = true) polygon(concat([[-34, 0], [-34, 6 + edge]], up(edge), [[cr*sin(60) + 12, cr*0.5], [cr*sin(60) + 12, 0]]));
piece("marble", "bought", "#3fae9a") translate([0, yh - 3.3 - marble/2, zc]) sphere(d = marble);
for (i = [0 : cups - 1]) let (x = (i - (cups - 1)/2)*(width - 20)/cups, h = cup*(1 - i*0.18), y = -length/2 + 52 + (i % 2)*34) { piece("cup", "bought", col[i % 5]) translate([x, y, z0]) difference() { cylinder(d1 = 46, d2 = 62, h = h); translate([0, 0, 3]) cylinder(d1 = 41, d2 = 57, h = h); }
  piece("score", "paper", "#26282c") translate([x, y - 42, z0]) linear_extrude(0.6) text(str((i + 1)*10), size = 14, halign = "center"); }
