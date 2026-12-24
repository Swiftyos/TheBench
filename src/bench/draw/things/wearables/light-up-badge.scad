// Light-up badge
// also: LED badge, flashing badge, light-up pin, glowing brooch, twinkling star badge
// A star that twinkles on your jacket. Slide the switch on the back and a light comes on in every point.
place("body");
size = 96;        // how wide the star is
points = 5;       // how many points there are
thick = 13;       // how thick it is
wall = 2;         // how thick the walls are
tip = 10;         // how round the points are
r = max(size, 88)/2; t = max(thick, 12); lit = ["#ff5a4a", "#ffe04a", "#6be07a", "#5ab8ff", "#ff7ad0"];
module star(o) { circle(r = r*0.54 + o, $fn = 32); for (i = [0 : points - 1]) rotate(i*360/points) hull() { circle(r = r*0.45 + o, $fn = 32); translate([0, r - tip]) circle(r = tip + o); } }
translate([0, 0, r + 4]) rotate([90, 0, 0]) {
  piece("star", "printed plastic", "#ffc53d") difference() { linear_extrude(t) star(0); translate([0, 0, -1]) linear_extrude(t - wall + 1) star(-wall); }
  piece("back", "printed plastic", "#f5f2ea") translate([0, 0, -wall]) linear_extrude(wall) star(0);
  for (i = [0 : points - 1]) piece("LED", "bought", lit[i%5]) rotate(i*360/points) translate([0, r - tip, t]) { translate([0, 0, -7]) cylinder(d = 8, h = 7); cylinder(d = 10, h = 1); translate([0, 0, 1]) sphere(d = 8); }
  for (s = [-1, 1]) piece("eye", "bought", "#26282c") translate([s*9, 4, t]) scale([1, 1.4, 0.6]) intersection() { sphere(d = 8); translate([0, 0, 10]) cube(20, center = true); }
  piece("smile", "bought", "#26282c") translate([0, 0, t]) linear_extrude(1) intersection() { difference() { circle(r = 14, $fn = 32); circle(r = 11, $fn = 32); } polygon([[0, 3], [-40, -30], [40, -30]]); }
  piece("battery holder", "bought", "#33373d") translate([-11, 0, 0]) cylinder(d = 22, h = 6);
  piece("control board", "bought", "#1f6f4a") translate([10, 0, 2]) cube([17, 20, 4], center = true);
  piece("slide switch", "bought", "#c8372d") translate([0, -17, 0]) { translate([0, 0, 2.5]) cube([13, 7, 5], center = true); translate([2, 0, -2]) cube([4, 4, 6], center = true); }
  piece("badge pin", "bought", "#c3c8cc") translate([0, 15, -wall]) { translate([0, 0, -1]) cube([36, 6, 2], center = true); translate([0, 0, -5]) rotate([0, 90, 0]) cylinder(d = 1.6, h = 32, center = true); for (s = [-1, 1]) translate([s*15, 0, -3.5]) cube([5, 5, 5], center = true); }
}
