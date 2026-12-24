// Party hat
// also: birthday hat, paper cone hat, new year hat, clown hat
// A cone rolled from one piece of stiff paper, with paper dots, a frill round the bottom and a fluffy pompom on top. Thin elastic goes under the chin.
place("body");
across = 130;     // how wide it is
height = 190;     // how high it is
pompom = 55;      // how big the pompom is
dots = 5;         // how many dots go round it
dot = 26;         // how big the dots are
frill = 16;       // how high the frill is
R = across/2; tip = height*(1 - 5/R); colours = ["#ffd23a", "#2fa7a0", "#ffffff"];
module cone(o) cylinder(r1 = R + o, r2 = 5 + o, h = tip);
piece("paper cone", "paper", "#e4372e") difference() { cone(0); translate([0, 0, -0.1]) cylinder(r1 = R - 1.1, r2 = 3.9, h = tip + 0.2); }
for (row = [0 : 2], i = [0 : dots - 1 - row]) piece("paper dot", "paper", colours[(i + row) % 3]) intersection() {
  difference() { cone(0.8); cone(0); }
  rotate((i + row*0.5)*360/(dots - row)) translate([0, 0, height*(0.22 + row*0.24)]) rotate([90, 0, 0]) cylinder(d = dot*(1 - row*0.14), h = R*2);
}
piece("tissue frill", "paper", "#ffd23a") linear_extrude(frill, scale = 0.96) difference() { polygon([for (i = [0 : 71]) let (r = i % 2 == 0 ? R + 9 : R + 2) [r*cos(i*5), r*sin(i*5)]]); circle(r = R + 0.4); }
puffs = 22; piece("pompom", "bought", "#ffd23a") translate([0, 0, tip + pompom*0.3]) { sphere(d = pompom*0.8); for (i = [0 : puffs - 1]) { z = 1 - 2*(i + 0.5)/puffs; q = sqrt(1 - z*z); translate([q*cos(i*137.5), q*sin(i*137.5), z]*pompom*0.33) sphere(d = pompom*0.32); } }
piece("elastic", "bought", "#f4f4f0") for (i = [0 : 11]) hull() for (j = [i, i + 1]) translate([-(R - 2.5)*cos(j*15), 0, 4 - height*0.62*sin(j*15)]) sphere(d = 3);
