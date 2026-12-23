// Mascot head
// also: mascot costume head, panda head, big animal head, costume animal head, foam mascot
// A big foam panda head covered in furry cloth, to wear right over your own. You look out through the dark net in the mouth.
place("body");
wide = 460;       // how wide the head is
high = 390;       // how high the head is
ear = 140;        // how big the ears are
eye = 62;         // how big the eyes are
mouth = 190;      // how wide the mouth is
neck = 250;       // how wide the neck hole is
foam = 10;        // how thick the foam is
fur = 3; a = wide/2; k = wide/460; black = "#26262b"; white = "#fbfaf4"; zc = high/2;
module ball(o) translate([0, 0, zc]) scale([1, 0.92, high/wide]) sphere(r = a + o);
module bump(o) translate([0, -a*0.8, zc - high*0.13]) scale([1.2, 0.72, 0.86]) sphere(r = a*0.38 + o);
module snout(o) { bump(o); }
module smile() translate([0, 0, zc - high*0.17]) rotate([90, 0, 0]) linear_extrude(600) intersection() { translate([0, mouth*0.42]) circle(r = mouth*0.62); translate([-mouth, -mouth]) square([2*mouth, mouth - 6]); }
module hole() translate([0, 0, -9]) cylinder(d = neck, h = zc);
module inside() { ball(-foam - fur); hole(); }
piece("foam shell", "foam", "#e9e4d6") difference() { ball(-fur); inside(); smile(); }
module patch(s, o) translate([s*a*0.4, 0, zc + high*0.1]) rotate([90, 0, 0]) linear_extrude(600) rotate(s*-24) offset(o) scale([0.82, 1.12]) circle(r = eye*0.94);
piece("furry cover", "cloth", white) difference() { ball(0); ball(-fur); hole(); smile(); snout(0); for (s = [-1, 1]) patch(s, 0.01); }
piece("snout", "cloth", white) difference() { snout(0); ball(-fur); smile(); }
/* You see out through the net, and nobody sees in. */
piece("mouth net", "net", "#3a1f2b") difference() { intersection() { union() { ball(-fur - 1); snout(-2); } smile(); } ball(-fur - 4); }
piece("nose", "felt", black) difference() { translate([0, -a*0.8 - a*0.26, zc - high*0.02]) scale([1.5, 0.7, 1]) sphere(r = 27*k); snout(0); ball(0); }
for (s = [-1, 1]) {
  piece("eye patch", "cloth", black) difference() { intersection() { ball(0); patch(s, -0.01); } ball(-fur); snout(0); }
  piece("eye", "bought", white) difference() { translate([s*a*0.39, -a*0.79, zc + high*0.11]) sphere(d = eye); ball(0); }
  piece("pupil", "bought", "#17171a") difference() { translate([s*a*0.37, -a*0.79 - eye*0.36, zc + high*0.115]) sphere(d = eye*0.5); translate([s*a*0.39, -a*0.79, zc + high*0.11]) sphere(d = eye); }
  piece("ear", "cloth", black) difference() { translate([s*a*0.72, 0, zc + high*0.4]) scale([1, 0.5, 1]) sphere(d = ear); ball(0); translate([s*a*0.72, -ear*0.3, zc + high*0.42]) scale([1, 0.5, 1]) sphere(d = ear*0.62); }
  piece("ear lining", "felt", "#e8a5b0") difference() { intersection() { translate([s*a*0.72, 0, zc + high*0.4]) scale([1, 0.5, 1]) sphere(d = ear); translate([s*a*0.72, -ear*0.3, zc + high*0.42]) scale([1, 0.5, 1]) sphere(d = ear*0.62); } ball(0); }
  piece("cheek", "felt", "#f6b0b8") difference() { intersection() { ball(2); translate([s*a*0.62, 0, zc - high*0.14]) rotate([90, 0, 0]) cylinder(r = 27*k, h = 600); } ball(0); snout(0); }
}
