// Snowflake
// also: snow flake, snowflake decoration, wooden snowflake, window snowflake
// A flat six-armed star with branches on every arm, cut from thin plywood and hung in the window on a thread.
place("hung");
across = 240;     // how wide it is
bar = 9;          // how wide the arms are
branches = 3;     // how many branches there are on a side
ply = 3;          // how thick the plywood is
thread = 90;      // how long the thread is
R = across/2 - bar/2;
module bar_(a, b) hull() { translate(a) circle(d = bar); translate(b) circle(d = bar); }
module arm() { bar_([0, 0], [0, R]); for (i = [1 : branches], s = [-1, 1]) { y = R*(0.18 + 0.62*i/(branches)); L = R*0.38*(1.12 - i*0.62/branches); bar_([0, y], [s*L*sin(60), y + L*cos(60)]); } translate([0, R - bar*0.6]) rotate(45) square(bar*1.7, center = true); }
piece("snowflake", "plywood", "#8ed1ec") rotate([90, 0, 0]) linear_extrude(ply, center = true) { for (a = [0 : 60 : 300]) rotate(a) arm(); difference() { circle(r = R*0.27, $fn = 6); circle(r = R*0.27 - bar, $fn = 6); } }
piece("thread", "rope", "#f7f4ea") translate([0, 0, R + bar*0.55]) cylinder(d = 2, h = thread);
