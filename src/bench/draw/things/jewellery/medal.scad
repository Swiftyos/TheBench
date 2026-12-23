// Medal
// also: award medal, winner's medal, prize medal, school medal, sports medal
// A round medal with a raised star, on a wide ribbon that goes over the head.
place("body");
medal = 80;       // how wide the medal is
thick = 6;        // how thick the medal is
rim = 6;          // how wide the raised rim is
ribbon = 34;      // how wide the ribbon is
drop = 300;       // how long the ribbon is, from the neck to the medal
points = 5;       // how many points there are
neck = 150;       // how wide the neck loop is
r = medal/2; zr = 2*r + 13; gold = "#e3b23c"; z1 = zr + 12 + drop; stripes = [[-0.5, -0.18, "#2456a6"], [-0.18, 0.18, "#ffffff"], [0.18, 0.5, "#d1344b"]];
module front(d, t) translate([0, -d, 0]) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
translate([0, 0, r]) {
  piece("medal", "plywood", gold) front(0, thick) difference() { union() { circle(r = r); translate([0, r + 4]) circle(r = 9); } translate([0, r + 6]) circle(r = 4); }
  piece("rim", "plywood", "#c8922a") front(thick/2 + 1.5, 3) difference() { circle(r = r); circle(r = r - rim); }
  piece("star", "plywood", "#fff1c4") front(thick/2 + 1.5, 3) polygon([for (i = [0 : 2*points - 1]) (i%2 ? 0.3 : 0.66)*r*[sin(i*180/points), cos(i*180/points)]]);
}
piece("ring", "bought", "#c9ced4") translate([0, 0, zr + 1]) rotate([0, 90, 0]) rotate_extrude() translate([8.6, 0]) circle(d = 3);
/* Each side of the ribbon goes from the ring up to the neck, in three stripes. */
for (s = [-1, 1], q = stripes) piece("ribbon", "ribbon", q[2]) translate([0, s < 0 ? -1 : 1, zr + 8]) rotate([90, 0, 0]) linear_extrude(2, center = true) polygon([[q[0]*14, 0], [q[1]*14, 0], [s*(neck/2) + q[1]*ribbon, drop], [s*(neck/2) + q[0]*ribbon, drop]]);
piece("neck ribbon", "ribbon", "#2456a6") translate([0, 0, zr + 8 + drop]) rotate([-28, 0, 0]) for (i = [0 : 17]) hull() for (q = [i, i + 1]) let(a = q*10) translate([-(neck/2)*cos(a), neck*0.62*sin(a), 0]) rotate(-(q - 9)*8) cube([ribbon*0.7*(0.55 + 0.45*abs(cos(a))), 1, 2], center = true);
