// Wizard staff
// also: magic staff, wizard's stick, sorcerer staff, druid staff, walking staff
// A knobbly wooden staff with four carved claws that hold a glass ball, a leather grip, and feathers and beads on a cord.
place("hand");
high = 1150;      // how high the staff is, up to the claws
thick = 40;       // how thick the staff is
ball = 120;       // how big the glass ball is
claws = 4;        // how many claws there are
grip = 170;       // how long the leather grip is
knots = 5;        // how many knobbly places there are
feathers = 3;     // how many feathers there are
r = thick/2; R = ball/2; zb = high + R*0.95; wood = "#7a4f2c"; dark = "#5a371c"; zg = high*0.62;
/* The staff goes up in short lengths, each a little to one side of the last, like a real branch. */
n = 14; function at(i) = [r*0.7*sin(i*97)*sin(i*180/n), r*0.7*cos(i*71)*sin(i*180/n), i*high/n];
module shaft() for (i = [0 : n - 1]) hull() { translate(at(i)) cylinder(r1 = r*(0.8 + 0.2*i/n), r2 = r*(0.8 + 0.2*i/n), h = 1); translate(at(i + 1)) cylinder(r = r*(0.8 + 0.2*(i + 1)/n), h = 1); }
module glass() translate([0, 0, zb]) sphere(r = R);
piece("staff", "hardwood", wood) { shaft(); for (i = [0 : knots - 1]) let(k = 2 + i*(n - 3)/max(1, knots - 1), q = at(floor(k))) translate(q + [r*0.62*cos(i*140), r*0.62*sin(i*140), 0]) scale([0.8, 0.8, 1.5]) sphere(r = r*0.62); hull() { translate([0, 0, high - 60]) cylinder(r = r, h = 1); translate([0, 0, high - 8]) cylinder(r = R*0.72, h = 8); } }
/* Each claw curves out round the ball and in again at the top. */
function claw(t) = let(a = -62 + t*128) [(R + 9 - 3*t)*cos(a), 0, zb + (R + 9 - 3*t)*sin(a)];
for (k = [0 : claws - 1]) piece("claw", "hardwood", dark) difference() { rotate(45 + k*360/claws) for (i = [0 : 6]) hull() { translate(claw(i/7)) sphere(r = 11 - i*1.1); translate(claw((i + 1)/7)) sphere(r = 11 - (i + 1)*1.1); } glass(); translate([0, 0, high - 100]) cylinder(r = R*0.72, h = 100); }
piece("glass ball", "bought", "#56b8f0") difference() { glass(); translate([0, 0, high - 100]) cylinder(r = R*0.72, h = 100); }
module sleeve(z0, h, t, col) piece("leather grip", "leather", col) difference() { translate([at(9)[0]*0.9, at(9)[1]*0.9, z0]) cylinder(r = r + t + 5, h = h); shaft(); }
for (i = [0 : 4]) sleeve(zg - grip/2 + i*grip/5, grip/5, i%2 ? 1 : 3, i%2 ? "#a8642f" : "#c98d4b");
piece("cord", "rope", "#e4572e") { translate([0, 0, zg + grip/2 + 4]) difference() { cylinder(r = r + 13, h = 8, center = true); translate([0, 0, -zg - grip/2 - 4]) shaft(); }
  for (i = [0 : feathers - 1]) hull() { translate([(i - (feathers - 1)/2)*9 - r*0.5, -r - 9, zg + grip/2 + 4]) sphere(d = 4); translate([(i - (feathers - 1)/2)*30 - r*0.5, -r - 13, zg + grip/2 - 66]) sphere(d = 4); } }
for (i = [0 : feathers - 1]) translate([(i - (feathers - 1)/2)*30 - r*0.5, -r - 13, zg + grip/2 - 66]) {
  piece("bead", "wood", ["#37b3a6", "#ffcf3f", "#e4344f"][i%3]) translate([0, 0, -9]) sphere(d = 20);
  piece("feather", "bought", ["#f5efe2", "#d9b48a", "#f5efe2"][i%3]) rotate([90, 0, (i - 1)*20]) translate([0, 0, -1]) linear_extrude(2) hull() { translate([0, -19]) circle(d = 5); translate([0, -70]) circle(d = 34); translate([0, -150]) circle(d = 5); }
}
