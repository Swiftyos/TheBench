// Soil moisture monitor
// also: plant monitor, plant sensor, soil sensor, moisture meter, thirsty plant alarm, plant sitter
// A stick with a display that you push into a plant pot. It measures how wet the soil is, and the light turns red when the plant is thirsty.
place("desk");
head = 62;        // how wide the head is
depth = 24;       // how thick the head is
wall = 2;         // how thick the case is
pot = 120;        // how wide the pot is
pot_height = 96;  // how high the pot is
leaves = 7;       // how many leaves there are
w = max(head, 56); h = w*0.92; d = max(depth, 24); soil = pot_height - 12; y0 = -pot*0.2; z0 = soil + 46;
module face(y) translate([0, y, z0 + h/2]) rotate([90, 0, 0]) children();
module leafy(o) hull() { circle(r = h/2 + o); translate([0, h*0.62]) circle(r = 4 + o); }
translate([-pot*0.12, y0, 0]) {
  piece("case", "printed plastic", "#58b368") difference() { face(d/2) linear_extrude(d) leafy(0); face(d/2 + 1) linear_extrude(d + 1 - wall) leafy(-wall); face(-d/2) translate([0, 5, 0]) cube([33, 21, 9], center = true); }
  piece("back", "printed plastic", "#2f6f4a") face(d/2 + 2) linear_extrude(2) leafy(0);
  piece("display", "bought", "#dff0d8") difference() { face(-d/2 + wall + 3) translate([0, 5, 1.5]) cube([36, 24, 3], center = true); face(-d/2 + wall + 1.2) translate([0, -1, 0]) linear_extrude(3) text("42", size = 12, halign = "center"); }
  for (s = [-1, 0, 1]) piece("LED", "bought", s < 0 ? "#ff5a4a" : s > 0 ? "#6fdc6f" : "#ffd23d") face(-d/2) translate([s*11, -h*0.27, 0]) { translate([0, 0, -6]) cylinder(d = 5, h = 6); sphere(d = 5); }
  piece("battery box", "bought", "#26282c") translate([0, d/2 - 8, z0 + h*0.42]) cube([44, 16, 26], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 3, z0 + h*0.86]) cube([21, 6, 18], center = true);
  piece("soil moisture sensor", "bought", "#23262b") translate([0, 1, z0 - 30]) difference() { cube([22, 4, 98], center = true); translate([0, 0, -34]) cube([6, 9, 50], center = true); } }
piece("pot", "bought", "#d98a5f") difference() { union() { cylinder(d1 = pot*0.7, d2 = pot*0.9, h = pot_height); translate([0, 0, pot_height*0.78]) cylinder(d = pot, h = pot_height*0.22); } translate([0, 0, 7]) cylinder(d1 = pot*0.7 - 14, d2 = pot*0.9 - 14, h = pot_height); }
piece("soil", "soil", "#4a3426") translate([0, 0, 7]) cylinder(d1 = pot*0.7 - 14, d2 = pot*0.88 - 16, h = soil - 7);
piece("plant", "plants", "#3f8f4f") translate([pot*0.16, pot*0.14, soil - 2]) { cylinder(d = 10, h = 30); for (i = [0 : leaves - 1]) rotate(i*360/leaves + 20) translate([0, 0, 8]) rotate([0, -58 + 14*(i % 2), 0]) translate([pot*0.36, 0, 0]) scale([1, 0.26, 0.1]) sphere(d = pot*0.74); }
