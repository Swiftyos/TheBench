// Cup and ball
// also: ball in a cup, bilboquet, catch cup, ball and cup game
// A wooden cup on a handle with a ball tied to it. Swing the ball up and catch it in the cup.
place("hand");
cup = 68;         // how wide the cup is
deep = 52;        // how deep the cup is outside
handle = 130;     // how long the handle is
ball = 46;        // how big the ball is
string = 190;     // how far the ball hangs down
wall = 5;         // how thick the cup's wall is
cord = 2.6;       // how thick the string is
r = cup/2; z1 = handle; red = "#e23b3b"; yellow = "#ffcf3f"; plain = "#d9a866"; x = r + ball/2 + 6;
/* Both parts are turned on a lathe: half of the outline, spun round the middle. */
piece("handle", "hardwood", plain) rotate_extrude() { polygon([[0, 0], [9, 0], [14, 5], [15, 11], [12, 18], [8, 23], [8.5, 32], [12, handle*0.45], [11, handle*0.7], [8, handle - 16], [8, handle - 11], [12, handle - 6], [12, handle], [7, handle], [7, handle + 6], [0, handle + 6]]); }
piece("cup", "hardwood", red) translate([0, 0, z1]) rotate_extrude() difference() {
  polygon(concat([[0, 0], [12, 0]], [for (a = [15 : 15 : 90]) [12 + (r - 12)*sin(a), deep*0.8*(1 - cos(a))]], [[r, deep], [0, deep]]));
  polygon(concat([for (a = [0 : 15 : 90]) [(r - wall)*sin(a), 9 + (deep - 9)*0.8*(1 - cos(a))]], [[r - wall, deep + 1], [0, deep + 1]])); translate([-1, -1]) square([8, 7]); }
for (q = [0.62, 0.82]) piece("painted ring", "ribbon", yellow) translate([0, 0, z1 + deep*q + 4]) difference() { cylinder(r = r + 1, h = 5); translate([0, 0, -1]) cylinder(r = r, h = 9); }
/* The string is tied round the neck and hangs down to the ball. */
zn = handle - 13.5; zb = z1 - string; piece("string", "rope", "#f5ead0") { translate([0, 0, zn]) rotate_extrude() translate([8 + cord/2, 0]) circle(d = cord);
  sweep([[8 + cord, 0, zn], [x*0.55, 0, zn - 4], [x*0.93, 0, zn - 34], [x, 0, zn - 90], [x, 0, zb + ball/2 - 2]], d = cord, smooth = true); }
piece("ball", "hardwood", "#2f7fd1") difference() { translate([x, 0, zb]) sphere(d = ball); translate([x, 0, zb + ball/2 - 3]) cylinder(d = cord, h = 9); }
