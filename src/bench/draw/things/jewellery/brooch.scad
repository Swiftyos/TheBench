// Brooch
// also: pin, flower brooch, lapel pin, scarf pin, corsage pin
// A metal flower with bright petals and a cluster of stones in the middle. A pin with a catch behind holds it to a coat.
place("body");
across = 56;      // how wide the flower is
petals = 7;       // how many petals there are
middle = 15;      // how big the middle is
rim = 1.4;        // how wide the metal edge of each petal is
stem = 34;        // how long the stem is
thick = 1.5;      // how thick the metal is
r = across/2; w = min(r*0.36, (r*0.62)*sin(180/petals)); d = r - w;
module petal(o) hull() { translate([0, d]) circle(r = w - o); translate([0, middle*0.36 + o]) circle(r = max(0.8, w*0.42 - o)); }
module leaf(o) translate([0, 11]) intersection() { translate([-10, 0]) circle(r = 16 - o); translate([10, 0]) circle(r = 16 - o); }
translate([0, 0, r + stem]) rotate([90, 0, 0]) {
  piece("back", "brass", "#c9a227") linear_extrude(thick) { for (i = [0 : petals - 1]) rotate(i*360/petals) petal(0); circle(d = middle); rotate(8) translate([-1.6, -r - stem + 6]) square([3.2, r + stem - 6]); translate([-2, -r - stem*0.35]) rotate(38) leaf(0); }
  for (i = [0 : petals - 1]) piece("petal", "clay", i%2 ? "#e85d75" : "#f28da0") translate([0, 0, thick]) rotate(i*360/petals) difference() { hull() { linear_extrude(1) petal(rim); linear_extrude(2.4) petal(rim + 1.6); } cylinder(d = middle, h = 20, center = true); }
  piece("leaf", "clay", "#3f8f5b") translate([-2, -r - stem*0.35, thick]) rotate(38) linear_extrude(1.6) leaf(rim);
  piece("middle", "brass", "#c9a227") translate([0, 0, thick]) cylinder(d = middle, h = 1.6);
  for (i = [0 : 6]) piece("stone", "bought", i ? "#ffd166" : "#fff3c9") translate([i ? middle*0.32*cos(i*60) : 0, i ? middle*0.32*sin(i*60) : 0, thick + 1.6]) scale([1, 1, 0.7]) difference() { sphere(d = middle*0.31); translate([0, 0, -middle]) cube(2*middle, center = true); }
  piece("pin", "bought", "#c4c8cc") { translate([-r*0.6, r*0.2 - 2.5, -1.2]) cube([r*1.2, 5, 1.2]); for (s = [-1, 1]) translate([s*r*0.55 - 2, r*0.2 - 2.5, -4.5]) cube([4, 5, 3.4]); translate([-r*0.62, r*0.2, -3.2]) rotate([0, 90, 0]) cylinder(d = 1, h = r*1.3); }
}
