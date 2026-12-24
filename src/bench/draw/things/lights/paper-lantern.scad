// Paper lantern
// also: chinese lantern, rice paper lamp, round paper lamp, party lantern
// A round paper shade stretched over bamboo hoops by a wire frame inside, with a bulb in the middle. Take the frame out and it folds flat.
place("hung");
across = 320;     // how wide it is
height = 260;     // how high the paper is
hoops = 7;        // how many hoops there are
opening = 120;    // how wide the holes at the top and bottom are
cord = 150;       // how long the top cord is
tassel = 130;     // how long the tassel is
function out(t) = opening/2 + (across - opening)/2*pow(sin(180*t), 0.62);   // how far out the paper is, from the bottom at 0 to the top at 1
n = hoops + 1; N = n*4;
skin = [for (i = [0 : N]) let (t = i/N) [out(t) - across*0.018*abs(sin(180*t*n)), height*t]];   // it sags in a little between the hoops
piece("paper", "paper", "#d93a2b") rotate_extrude() polygon(concat(skin, [for (i = [N : -1 : 0]) [skin[i][0] - 1.5, skin[i][1]]]));
for (i = [1 : hoops]) piece("hoop", "bamboo", "#e8b93c") translate([0, 0, height*i/n]) rotate_extrude() translate([out(i/n) + 0.8, 0]) circle(d = 3, $fn = 6);
for (z = [-14, height]) piece("rim", "card", "#e8b93c") translate([0, 0, z]) rotate_extrude() translate([opening/2 - 3, 0]) square([5, 14]);
piece("wire frame", "steel", "#8a8d90") { for (s = [-1, 1]) translate([s*(opening/2 - 5), 0, -8]) cylinder(d = 4, h = height + 16); for (z = [-8, height + 8]) translate([0, 0, z]) rotate([0, 90, 0]) cylinder(d = 4, h = opening - 6, center = true); }
piece("bulb holder", "bought", "#f2efe6") translate([0, 0, height - 24]) cylinder(d = 38, h = 30);
piece("light bulb", "bought", "#fff2cc") translate([0, 0, height - 24]) { translate([0, 0, -26]) cylinder(d1 = 44, d2 = 26, h = 26); translate([0, 0, -44]) sphere(d = 62); }
piece("cord", "bought", "#26282c") translate([0, 0, height + 10]) cylinder(d = 6, h = cord);
piece("bead", "hardwood", "#e8b93c") translate([0, 0, -23]) sphere(d = 26);
piece("tassel", "cloth", "#d93a2b") translate([0, 0, -35 - tassel]) { cylinder(d1 = 42, d2 = 24, h = tassel*0.86); translate([0, 0, tassel*0.86]) cylinder(d1 = 24, d2 = 14, h = tassel*0.14); }
