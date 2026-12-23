// Foam axe
// also: costume axe, toy axe, battle axe, viking axe, larp axe, dwarf axe
// A big two-bladed axe for dressing up. The blades are soft foam, glued up in layers round a wooden pole.
place("hand");
long = 820;       // how long the pole is
pole = 25;        // how thick the pole is
blade = 250;      // how long each cutting edge is
reach = 150;      // how far each blade sticks out
foam = 10;        // how thick each layer of foam is
wraps = 9;        // how many turns of leather there are on the grip
b = blade/2; y = long/2 - b*0.8; z = max(pole/2 + 3, foam + 5);
module wing(o) difference() { intersection() { translate([reach*0.15, 0]) circle(r = b - o); translate([0, -b]) square([reach*0.15 + b, blade]); translate([reach - b*1.1 - o, 0]) circle(r = b*1.1); } for (s = [-1, 1]) translate([reach*0.16, s*(b*0.98 + o*0.4)]) circle(r = b*0.66 + o*0.4); }
module blade_(o) { wing(o); translate([0, -b*0.34 + o]) square([reach*0.5, b*0.68 - 2*o]); }
translate([0, 0, z]) {
  piece("pole", "wood", "#8a5a33") rotate([90, 0, 0]) cylinder(d = pole, h = long, center = true);
  for (s = [0, 1]) mirror([s, 0, 0]) translate([0, y, 0]) {
    piece("blade", "foam", "#b9c0c7") difference() { linear_extrude(2*foam, center = true) intersection() { blade_(0); translate([reach*0.42 - b*1.1, 0]) circle(r = b*1.24); } rotate([90, 0, 0]) cylinder(d = pole, h = 2*blade, center = true); }
    piece("sharp edge", "foam", "#eef1f4") for (f = [0, 1]) mirror([0, 0, f]) difference() { hull() { linear_extrude(1) intersection() { translate([reach - b*1.1, 0]) circle(r = b*1.1); translate([reach*0.36, -b]) square(blade); translate([reach*0.15, 0]) circle(r = b); } linear_extrude(foam) intersection() { translate([reach - b*1.1 - 24, 0]) circle(r = b*1.1); translate([reach*0.36, -b]) square(blade); translate([reach*0.15, 0]) circle(r = b*0.92); } } linear_extrude(99, center = true) translate([reach*0.42 - b*1.1, 0]) circle(r = b*1.24); }
  }
  piece("binding", "leather", "#5b3a24") for (q = [-1, 1]) translate([0, y + q*(b*0.34 + 11), 0]) rotate([90, 0, 0]) difference() { cylinder(d = pole + 8, h = 22, center = true); cylinder(d = pole, h = 30, center = true); }
  for (i = [0 : wraps - 1]) piece("grip wrap", "leather", i%2 ? "#5b3a24" : "#8c5a35") translate([0, -long/2 + 34 + (i + 0.5)*long*0.028, 0]) rotate([90, 0, 0]) difference() { cylinder(d = pole + 6, h = long*0.028, center = true); cylinder(d = pole, h = 99, center = true); }
  piece("end cap", "foam", "#d4a72c") translate([0, -long/2, 0]) rotate([90, 0, 0]) difference() { translate([0, 0, -30]) { cylinder(d = pole + 22, h = 36); translate([0, 0, 36]) cylinder(d1 = pole + 22, d2 = pole, h = 14); } translate([0, 0, -31]) cylinder(d = pole, h = 31); }
}
