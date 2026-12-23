// Canoe paddle
// also: paddle, wooden paddle, oar, single blade paddle
// A wide thin blade on a round shaft, with a cross grip for the top hand. It's glued from a dark and a light wood.
place("hand");
length = 1450;    // how long it is
blade = 520;      // how long the blade is
width = 200;      // how wide the blade is
shaft = 30;       // how thick the shaft is
thick = 12;       // how thick the blade is
grip = 110;       // how wide the grip is
y0 = -length/2; yb = y0 + blade; dark = "#8a5a34"; pale = "#e2c08d";
module outline() hull() { translate([0, y0 + width*0.42]) scale([1, 0.84]) circle(d = width); translate([0, y0 + blade*0.55]) circle(d = width*0.86); translate([0, yb]) circle(d = shaft*0.7); }
translate([0, 0, shaft/2]) {
  piece("shaft", "hardwood", pale) { translate([0, length/2 - 18, 0]) rotate([90, 0, 0]) cylinder(d = shaft, h = length - blade*0.62 - 18); translate([0, y0 + blade*0.62, 0]) rotate([90, 0, 0]) cylinder(d1 = shaft, d2 = thick, h = blade*0.5); }
  piece("blade", "hardwood", dark) translate([0, 0, -thick/2]) linear_extrude(thick) difference() { outline(); translate([0, y0 + blade*0.75]) square([shaft - 2, blade*1.3], center = true); }
  piece("blade tip", "hardwood", pale) translate([0, 0, -thick/2]) linear_extrude(thick) intersection() { outline(); translate([0, y0 + blade*0.05 - 100]) square([shaft - 2, 200 + blade*0.05*0 + 0.1], center = true); }
  piece("grip", "hardwood", dark) translate([0, length/2 - 9, 0]) hull() { for (s = [-1, 1]) translate([s*(grip/2 - 17), 6, 0]) sphere(d = 36, $fn = 20); translate([0, -34, 0]) rotate([90, 0, 0]) cylinder(d = shaft, h = 4, center = true); }
}
