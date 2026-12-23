// Door wedge
// also: door stop, doorstop, door stopper, wedge, door jammer
// An oak wedge with rubber underneath. Push it under a door and the door stays open. The loop hangs it on the handle.
place("floor");
long = 130;       // how long the wedge is
wide = 44;        // how wide the wedge is
high = 40;        // how high the thick end is
tip = 5;          // how high the thin end is
rubber = 3;       // how thick the rubber is
grooves = 5;      // how many grooves there are on top
L = long/2; hx = L - 17; hz = rubber + high*0.45; run = long - 28; up = high - tip;
piece("wedge", "hardwood", "#c98f52") difference() {
  rotate([90, 0, 0]) linear_extrude(wide, center = true) difference() {
    offset(2) offset(-2) polygon([[-L, rubber], [L, rubber], [L, high - 12], [L - 4, high - 4], [L - 14, high], [L - 28, high], [-L, rubber + tip]]);
    for (i = [0 : grooves - 1]) { q = 0.12 + i*0.5/max(1, grooves - 1); translate([-L + q*run, rubber + tip + q*(up - rubber) + 1.2]) circle(d = 5, $fn = 20); }
  }
  translate([hx, 0, hz]) rotate([90, 0, 0]) cylinder(d = 8.4, h = wide + 2, center = true);
}
piece("rubber pad", "rubber", "#2b2f33") translate([0, 0, rubber/2]) cube([long - 4, wide - 2, rubber], center = true);
p = [[hx, -wide/2 - 4, hz], [hx + 16, -wide/2 - 3, hz - 2], [L + 14, -wide/2 + 2, 9], [L + 34, -wide*0.42, 3.4], [L + 56, -wide*0.28, 3.4], [L + 68, 0, 3.4], [L + 56, wide*0.28, 3.4], [L + 34, wide*0.42, 3.4], [L + 14, wide/2 - 2, 9], [hx + 16, wide/2 + 3, hz - 2], [hx, wide/2 + 4, hz]];
piece("rope loop", "rope", "#d1495b") for (i = [0 : len(p) - 1]) hull() { translate(p[i]) sphere(d = 7, $fn = 16); translate(p[(i + 1) % len(p)]) sphere(d = 7, $fn = 16); }
