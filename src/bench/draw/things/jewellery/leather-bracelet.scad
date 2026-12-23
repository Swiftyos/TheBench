// Leather bracelet
// also: leather cuff, wrist band, name bracelet, engraved bracelet, friendship band
// A strip of leather that goes round the wrist and closes with two press studs, with a small metal plate for a name.
place("body");
wrist = 175;      // how far it is round the inside
wide = 24;        // how wide the strip is
overlap = 32;     // how far the ends overlap
plate = 42;       // how long the name plate is
leather = 2.5;    // how thick the leather is
r = wrist/2/PI; lap = overlap/r*57.3; t = leather + 0.2; steps = 72; turn = 360 + lap;
function out(a) = r + t*a/360;
module band(a0, a1, h, i, o) linear_extrude(h, center = true) polygon(concat([for (k = [0 : steps]) let(a = a0 + (a1 - a0)*k/steps) (out(a) + i)*[cos(a), sin(a)]], [for (k = [steps : -1 : 0]) let(a = a0 + (a1 - a0)*k/steps) (out(a) + o)*[cos(a), sin(a)]]));
p = plate/r*57.3; mid = 360*0.45;
translate([0, 0, wide/2]) rotate(-90 - mid) {
  piece("strap", "leather", "#7a4a2b") band(0, turn, wide, 0, leather);
  piece("name plate", "bought", "#d8dadd") band(mid - p/2, mid + p/2, wide*0.5, leather, leather + 1.2);
  piece("engraving", "bought", "#55585c") for (k = [0 : 4]) band(mid - p*0.32 + k*p*0.14, mid - p*0.32 + k*p*0.14 + p*0.07, wide*(k%2 ? 0.16 : 0.26), leather + 1.2, leather + 1.5);
  for (s = [-1, 1]) piece("rivet", "bought", "#c9a227") rotate(mid + s*(p/2 - 3.5)) translate([out(mid) + leather + 1, 0, 0]) rotate([0, 90, 0]) scale([1, 1, 0.5]) sphere(d = 4.5);
  for (k = [0 : 8], s = [0, 1]) if (abs(75 + k*9 - 110) < 30) piece("lace", "leather", "#e9c46a") for (d = [-1, 1]) band(mid + (s ? -1 : 1)*(p/2 + 10 + k*9) - 2, mid + (s ? -1 : 1)*(p/2 + 10 + k*9) + 2, wide*0.6, leather, leather + 1.4);
  for (k = [0.28, 0.72]) piece("press stud", "bought", "#c9a227") rotate(360 + lap*k) translate([out(360 + lap*k) + leather - 0.3, 0, 0]) rotate([0, 90, 0]) { cylinder(d = 10, h = 1.4); cylinder(d = 6, h = 2.2); }
}
