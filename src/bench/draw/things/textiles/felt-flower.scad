// Felt flower
// also: fabric flower, cloth flower, artificial flower, craft flower, everlasting flower
// A flower that never fades: two rings of cupped felt petals round a button, on a wire stem with two leaves.
place("hand");
flower = 120;     // how wide the flower is
petals = 7;       // how many petals there are in each ring
cup = 22;         // how much the petals curl up
button = 30;      // how big the button in the middle is
stem = 270;       // how long the stem is
leaf = 92;        // how long the leaves are
felt = 3;         // how thick the felt is
r = flower/2; green = "#4d9a5b"; R = (r*r + cup*cup)/2/cup; pw = 1.12*r*sin(180/petals);
/* The petals are cut from a shallow bowl of felt: a slice of a big hollow ball. */
module bowl(R, d) translate([0, 0, R]) difference() { sphere(r = R); sphere(r = R - felt); }
module petal(q, wide, w0) hull() { translate([0, 0.2*q]) circle(r = wide*0.42); translate([0, q - wide*0.86]) circle(r = wide*0.86); translate([0, q - 4]) circle(r = 4); }
module ring(q, wide, name, col, turn) for (i = [0 : petals - 1]) piece(name, "felt", col) intersection() { children(); translate([0, 0, -5]) linear_extrude(cup*1.25 + 5) difference() { rotate(i*360/petals + turn) petal(q, wide); circle(r = 7); intersection() { rotate((i + 1)*360/petals + turn) petal(q, wide + 0.01); } } }
translate([0, 0, stem]) rotate([32, 0, -12]) {
  ring(r, pw, "outer petal", "#e4344f", 0) bowl(R);
  translate([0, 0, felt + 0.05]) ring(r*0.7, pw*0.74, "inner petal", "#ff8a5c", 180/petals) bowl(R*0.62);
  piece("middle", "felt", "#ffd84d") translate([0, 0, felt*2 - 0.4]) cylinder(d1 = button*1.25, d2 = button*1.1, h = 4);
  piece("button", "bought", "#7a4526") translate([0, 0, felt*2 + 3.6]) difference() { cylinder(d = button, h = 4); translate([0, 0, 2.5]) cylinder(d = button - 6, h = 3); for (a = [45 : 90 : 315]) rotate(a) translate([button*0.13, 0, -1]) cylinder(d = 3, h = 9); }
  piece("green cup", "felt", green) translate([0, 0, -14]) cylinder(d1 = 9, d2 = 32, h = 14.4);
}

bend = [for (i = [0 : 12]) let(t = i/12) [0, 26*sin(t*180)*(1 - t*0.3), stem*t*1]];
piece("stem", "wire", green) difference() { for (i = [0 : 11]) hull() { translate(bend[i] - [0, 0, 11]) sphere(d = 5); translate(bend[i + 1] - [0, 0, 11]) sphere(d = 5); } translate([0, 0, stem]) rotate([32, 0, -12]) translate([0, 0, -14]) cylinder(d1 = 9, d2 = 32, h = 20); }
for (s = [-1, 1]) let(q = bend[s < 0 ? 4 : 6]) piece("leaf", "felt", s < 0 ? green : "#7dbb6d") translate(q + [s*2.2, 0, -11]) rotate([0, s*48, 0]) translate([0, 0, 0]) rotate([90, 0, 0]) linear_extrude(felt, center = true) difference() { intersection() { translate([-leaf*0.42, leaf/2]) circle(r = leaf*0.653); translate([leaf*0.42, leaf/2]) circle(r = leaf*0.653); } translate([-0.8, leaf*0.2]) square([1.6, leaf*0.55]); }
