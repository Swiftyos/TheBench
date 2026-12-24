// Belt
// also: leather belt, waist belt, trouser belt
// A leather strap that goes round the waist. Its end goes through the buckle and a keeper loop, and the pin drops into one of the holes.
place("body");
waist = 860;      // how far it is round the waist
wide = 38;        // how wide the strap is
holes = 5;        // how many holes there are
gap = 24;         // how far apart the holes are
tongue = 180;     // how long the end past the buckle is
leather = 3;      // how thick the leather is
rx = waist/6.283*1.13; ry = rx*0.75; t = leather; tan = "#8c4a24";
module oval(o, h) linear_extrude(h) scale([1, (ry + o)/(rx + o)]) circle(r = rx + o);
module face(z) translate([0, 0, z]) rotate([90, 0, 0]) linear_extrude(500) children();
translate([0, 0, 9]) {
  piece("strap", "leather", tan) difference() { oval(0, wide); translate([0, 0, -1]) oval(-t, wide + 2); }
  piece("end of the strap", "leather", tan) difference() { intersection() { oval(t, wide); face(0) polygon([[-20, 0], [tongue - 22, 0], [tongue, wide/2], [tongue - 22, wide], [-20, wide]]); } translate([0, 0, -1]) oval(0, wide + 2); face(wide/2) for (i = [0 : holes - 1]) translate([20 + i*gap, 0]) circle(d = 6); }
  piece("buckle", "bought", "#d9b13b") difference() { intersection() { translate([0, 0, -9]) oval(t + 5, wide + 18); face(0) { difference() { translate([-26, -8]) square([48, wide + 16]); translate([-18, 0]) square([32, wide]); } translate([-20, wide/2 - 3]) square([40, 6]); } } translate([0, 0, -10]) oval(t, wide + 20); }
  piece("keeper loop", "leather", "#5f2f16") difference() { intersection() { translate([0, 0, -t]) oval(2*t, wide + 2*t); face(-t) translate([20 + gap*2.5 - 6, 0]) square([12, wide + 2*t]); } oval(t, wide); translate([0, 0, -t - 1]) oval(-t, wide + 2*t + 2); }
}
