// Box kite
// also: cellular kite, square kite
// Four long sticks held apart by crosses, with a band of cloth round each end. It flies steadily in a strong wind.
place("hand");
length = 900;     // how long it is
side = 320;       // how wide each side is
band = 260;       // how wide the bands of cloth are
stick = 8;        // how thick the sticks are
r = side/2;
rotate([62, 0, 0]) translate([0, 0, -length/2]) {
  for (a = [0 : 90 : 270]) piece("long stick", "wood", "#d9b27c") rotate(a + 45) translate([r*sqrt(2), 0, 0]) cylinder(d = stick, h = length);
  for (z = [band/2, length - band/2], a = [45, 135]) piece("cross stick", "wood", "#c79a63") translate([0, 0, z + (a > 90 ? stick : 0)]) rotate(a) rotate([0, 90, 0]) cylinder(d = stick, h = 2*r*sqrt(2) - stick, center = true);
  for (z = [0, length - band]) piece("sail", "cloth", z > 0 ? "#e4572e" : "#f3c623") translate([0, 0, z]) linear_extrude(band) difference() { offset(stick/2 + 1) square(side, center = true); offset(stick/2) square(side, center = true); }
  piece("bridle", "rope", "#f4efe2") for (z = [band*0.5, length*0.62]) hull() { translate([0, -r - stick/2 - 1, z]) sphere(d = 2.5); translate([0, -r - 260, length*0.38]) sphere(d = 2.5); }
}
