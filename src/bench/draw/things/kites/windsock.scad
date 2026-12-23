// Windsock
// also: wind sock, wind cone, airfield windsock, garden windsock
// A striped cloth cone on a tall pole. It swings round to show where the wind goes, and the stronger the wind, the straighter it flies.
place("ground");
pole = 1900;      // how high the pole is
length = 950;     // how long the sock is
mouth = 230;      // how wide the mouth is
tip = 120;        // how wide the thin end is
rings = 5;        // how many stripes it has
tube = 30;        // how thick the pole is
droop = 14;       // how far the sock hangs down, degrees
orange = "#f26a1b"; white = "#f7f3e6"; steel = "#c9ced3"; yh = 80;
piece("ground spike", "bought", "#3a3d40") { difference() { cylinder(d = tube + 8, h = 160); translate([0, 0, 4]) cylinder(d = tube, h = 200); } translate([0, 0, 2]) cylinder(d = 110, h = 4); translate([0, 0, 6]) for (a = [0, 90]) rotate(a) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { polygon([[-50, 0], [50, 0], [tube/2 + 4, 70], [-tube/2 - 4, 70]]); translate([-tube/2 - 2, -1]) square([tube + 4, 90]); } }
piece("pole", "aluminium", steel) translate([0, 0, 4]) difference() { cylinder(d = tube, h = pole - 4); translate([0, 0, -1]) cylinder(d = tube - 4, h = pole); }
piece("pole cap", "bought", "#2b2d30") translate([0, 0, pole]) { cylinder(d = tube + 6, h = 10); translate([0, 0, -30]) cylinder(d = tube - 4, h = 31); cylinder(d = 10, h = 92); translate([0, 0, 86]) cylinder(d = 20, h = 8); }
turns([0, 0, pole], [0, 0, 1]) translate([0, 0, pole + 48]) {
  piece("turning collar", "bought", "#2b2d30") difference() { cylinder(d = 26, h = 70, center = true); cylinder(d = 10, h = 80, center = true); }
  piece("hoop", "steel", steel) { translate([0, yh, 0]) rotate([90, 0, 0]) rotate_extrude($fn = 40) translate([mouth/2 - 3, 0]) circle(d = 6, $fn = 10); for (z = [-26, 26]) rotate([-90, 0, 0]) translate([0, -z, 12]) cylinder(d = 6, h = yh - 9, $fn = 10); translate([0, yh, 0]) for (z = [-1, 1]) translate([0, 0, z*(mouth/4 + 10)]) cylinder(d = 6, h = mouth/2 - 26, center = true, $fn = 10); }
  translate([0, yh, 0]) rotate([-90 - droop, 0, 0]) for (i = [0 : rings - 1]) { h = length/rings; r1 = (mouth + 4 - (mouth - tip)*i/rings)/2; r2 = (mouth + 4 - (mouth - tip)*(i + 1)/rings)/2; piece("cloth ring", "cloth", i % 2 == 0 ? orange : white) translate([0, 0, i*h - (i == 0 ? 8 : 0)]) difference() { cylinder(r1 = r1, r2 = r2, h = h + (i == 0 ? 8 : 0), $fn = 40); translate([0, 0, -1]) cylinder(r1 = r1 - 2 + 0.05, r2 = r2 - 2 - 0.05, h = h + 10, $fn = 40); } }
}
