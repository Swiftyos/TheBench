// Candy dispenser
// also: gumball machine, sweet dispenser, bubble gum machine, candy machine, nut dispenser
// Turn the big knob once and a few sweets drop from the ball, through the wheel with pockets, and out at the little door.
place("desk");
globe = 210;      // how big the ball is
height = 170;     // how high the red part is
sweet = 32;       // how big the sweets are
full = 0.62;      // how full it is
wall = 3;         // how thick the walls are
knob = 64;        // how big the knob is
R = max(globe, 160)/2; B = R*1.05; T1 = R*0.8; zc = height + sqrt(R*R - T1*T1*0.72); n = 48; b = min(sweet, R*0.3); a = 0.95*b; dz = sqrt(b*b - a*a/3); z0 = height + 11; c = ["#ff5a4a", "#ffd23d", "#46b8ff", "#6be07a", "#ff7ad0", "#ff9a3d", "#9a6bff"]; layers = floor((2*R*full - 16)/dz);
piece("body", "printed plastic", "#e4372e") difference() { union() { cylinder(r1 = B, r2 = B - 6, h = 16, $fn = n); translate([0, 0, 16]) cylinder(r1 = B - 14, r2 = T1 - 6, h = height - 28, $fn = n); translate([0, 0, height - 12]) cylinder(r = T1, h = 12, $fn = n); } translate([0, 0, -1]) cylinder(r1 = B - 14 - wall, r2 = T1 - 6 - wall, h = height - 11, $fn = n); translate([0, 0, height - 14]) cylinder(d = 2*b, h = 40); translate([0, -B, 46]) cube([62, 2*B - 40, 46], center = true); }
piece("bottom", "printed plastic", "#26282c") cylinder(r = B - 14 - wall - 0.8, h = 4, $fn = n);
piece("pocket wheel", "printed plastic", "#f5f2ea") translate([0, 0, height]) difference() { cylinder(r = T1 - 8, h = 6, $fn = n); for (q = [0 : 4]) rotate(q*72) translate([T1*0.5, 0, -1]) cylinder(d = b + 5, h = 20); }
piece("globe", "clear plastic", "#f2fbff") difference() { intersection() { translate([0, 0, zc]) sphere(r = R, $fn = n); translate([-300, -300, height]) cube([600, 600, 2*(zc - height)]); } translate([0, 0, zc]) sphere(r = R - 3, $fn = n); }
piece("floor plate", "printed plastic", "#f5f2ea") translate([0, 0, height + 6]) cylinder(r = sqrt(pow(R - 3, 2) - pow(zc - height - 6, 2)) - 1, h = 5, $fn = n);
for (k = [0 : layers - 1]) let(z = z0 + b/2 + k*dz, o = k%2, m = ceil(R/a)) piece("sweets", "bought", c[k%7]) translate([0, 0, z]) for (i = [-m : m], j = [-m : m]) let(x = a*(i + (abs(j)%2)*0.5) + o*a/2, y = a*0.866*j + o*a*0.2887) if (x*x + y*y + pow(z - zc, 2) < pow(R - 4 - b/2, 2)) translate([x, y, 0]) sphere(d = b, $fn = 12);
piece("lid", "printed plastic", "#e4372e") translate([0, 0, 2*zc - height]) { translate([0, 0, 0]) cylinder(r1 = T1 + 3, r2 = T1*0.7, h = 16, $fn = n); translate([0, 0, 16]) cylinder(d = 22, h = 8); translate([0, 0, 32]) sphere(d = 26); }
turns([0, 0, height*0.68], [0, 1, 0]) piece("knob", "bought", "#c3c8cc") translate([0, 0, height*0.68]) rotate([90, 0, 0]) { cylinder(d = 14, h = B + 4); translate([0, 0, B - 4]) { cylinder(d = knob, h = 7, $fn = 40); hull() for (s = [-1, 1]) translate([s*(knob/2 - 8), 0, 7]) cylinder(d1 = 14, d2 = 10, h = 18); } }
piece("knob plate", "bought", "#ffc53d") translate([0, -B + 8, height*0.68]) rotate([90, 0, 0]) difference() { cylinder(d = knob + 16, h = 6, $fn = 40); translate([0, 0, -1]) cylinder(d = 14, h = 20); }
piece("little door", "bought", "#c3c8cc") translate([0, -B + 12, 46]) rotate([-8, 0, 0]) difference() { cube([60, 4, 44], center = true); translate([0, -2, -14]) cube([26, 2.4, 6], center = true); }
