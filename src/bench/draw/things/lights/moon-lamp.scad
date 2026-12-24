// Moon lamp
// also: moon light, printed moon, lunar lamp, full moon lamp
// A hollow printed moon with craters, lit from inside by an LED. It rests on two pieces of plywood that slot into each other.
place("desk");
moon = 170;       // how big the moon is
wall = 3;         // how thick the wall is
craters = 26;     // how many craters there are
crater_depth = 0.3;   // how deep the craters are, as a share of their width
stand = 72;       // how high the stand is
ply = 9;          // how thick the plywood is
R = moon/2; low = stand*0.5; c = low + R; puck = 5*5; seat = c - sqrt(R*R - pow(puck + 1, 2)); half = R*0.62;
size = rands(0, 1, craters, 12);
module dishes(o) for (i = [0 : craters - 1]) {   // each crater is cut with a ball that only dips into the moon
  a = 5 + 19*pow(size[i], 2.2); w = R*sin(a); u = w*crater_depth; r = (w*w + u*u)/(2*u); up = 0.88 - 1.6*(i + 0.5)/craters;
  rotate([0, 0, i*137.5 + 200]) rotate([0, 90 - asin(up), 0]) translate([0, 0, R*cos(a) - u + r]) sphere(r = r + o, $fn = 40);
}
piece("moon", "printed plastic", "#efe6c8") translate([0, 0, c]) difference() {
  difference() { sphere(r = R); dishes(0); }
  difference() { sphere(r = R - wall); dishes(wall); }
  translate([0, 0, -c]) cylinder(r = puck + 1, h = c);
}
module cradle(slot) rotate([90, 0, 0]) linear_extrude(ply, center = true) difference() {
  translate([-half, 0]) square([2*half, stand]); translate([0, c]) circle(r = R + 0.1); translate([-puck - 0.5, seat]) square([2*puck + 1, stand]);
  hull() for (m = [-1, 1]) translate([m*half*0.55, 0]) circle(r = 7); translate([-ply/2, slot]) square([ply, seat/2 + 4]);
}
piece("stand", "plywood", "#a8703a") cradle(seat/2 + 3.5);
rotate(90) piece("stand across", "plywood", "#a8703a") cradle(-0.5);
piece("LED light", "bought", "#fff6d8") translate([0, 0, seat]) { cylinder(r = puck, h = 8); translate([0, 0, 8]) cylinder(d = 30, h = 5); }
piece("switch", "bought", "#e4372e") translate([0, -half - 3, 20]) cube([9, 6, 13], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([0, half + 4, 16]) cube([9, 8, 4], center = true);
