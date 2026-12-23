// Chopsticks
// also: pair of chopsticks, eating sticks, chopstick set
// Two thin sticks, square where you hold them and round at the tips, lying on a small clay rest that keeps the tips off the table.
place("desk");
length = 220;     // how long the sticks are
thick = 10;       // how thick the upper ends are
tip = 5;          // how thick the tips are
apart = 22;       // how far apart they lie
rest = 14;        // how high the rest is
y0 = -length/2 + 34; w0 = tip + (thick - tip)*42.5/length; z0 = rest - 2 + w0/2; slope = asin((z0 - thick/2)/(length - 34));   // the thick ends lie on the table
module stick(a, b) { u = a/length; v = b/length; hull() for (q = [u, v]) translate([0, -length/2 + q*length, 0]) rotate([-90, 0, 0]) linear_extrude(0.1) { w = tip + (thick - tip)*min(1, q*1.25); offset(w*0.16) square(w*0.68, center = true); } }
for (s = [-1, 1]) translate([s*apart/2, y0, z0]) rotate(-s*1.5) rotate([-slope, 0, 0]) translate([0, -y0, 0]) {
  piece("chopstick", "hardwood", "#a8322a") stick(0, length);
  piece("gold ring", "bought", "#e0b23c") translate([0, length*0.24, 0]) rotate([-90, 0, 0]) linear_extrude(6) difference() { w = thick + 1.6; offset(w*0.16) square(w*0.68, center = true); offset(thick*0.16) square(thick*0.68, center = true); }
}
piece("chopstick rest", "clay", "#2f8c8c") translate([0, y0, 0]) rotate([0, 90, 0]) rotate(180) linear_extrude(apart + 44, center = true) difference() { hull() { translate([0, -11]) square([3, 22]); translate([rest - 5, -7]) circle(r = 5); translate([rest - 5, 7]) circle(r = 5); } translate([rest + 9, 0]) circle(r = 11); }
