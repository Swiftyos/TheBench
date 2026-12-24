// Badge
// also: button badge, pin badge, pin back button, name badge, star badge
// A round metal badge with a printed star under clear film, and a safety pin behind.
place("body");
across = 58;      // how wide it is
dome = 7;         // how much it bulges
rim = 4;          // how wide the coloured edge is
star = 0.72;      // how big the star is beside the badge
points = 5;       // how many points the star has
thick = 1.5;      // how thick the metal is
r = across/2; b = (r*r + dome*dome)/2/dome;
module cap(o, r1 = r) rotate_extrude() polygon(concat([[0, 0], [r1, 0]], [for (i = [12 : -1 : 0]) let(x = r1*i/12) [x, sqrt(b*b - x*x) - b + dome + o]]));
module starry(s) polygon([for (k = [0 : 2*points - 1]) (k%2 ? 0.46 : 1)*s*[sin(k*180/points), cos(k*180/points)]]);
translate([0, 0, r]) rotate([90, 0, 0]) {
  piece("edge", "steel", "#264e86") difference() { cap(0); translate([0, 0, -1]) cylinder(r = r - rim, h = 99); }
  piece("front", "steel", "#fdf6e3") difference() { cap(0, r - rim); translate([0, 0, -1]) linear_extrude(99) starry((r - rim)*star/0.9); }
  piece("star", "paper", "#f3a712") intersection() { cap(0.3, r - rim); linear_extrude(99) starry((r - rim)*star/0.9); }
  piece("back", "steel", "#c9ccd0") translate([0, 0, -thick]) cylinder(r = r, h = thick);
  piece("pin", "bought", "#d7dade") translate([0, r*0.35, -thick]) { translate([-r*0.7, -3, -1.2]) cube([r*1.4, 6, 1.2]); for (s = [-1, 1]) translate([s*r*0.62 - 2, -3, -5]) cube([4, 6, 4]); translate([0, 0, -4]) rotate([0, 90, 0]) cylinder(d = 1.2, h = r*1.4, center = true); }
}
