// Pencil case
// also: pencil pouch, pen case, pencil bag, crayon case
// A round cloth case made to look like a giant pencil. The zip along the top opens it from end to end.
place("desk");
length = 230;     // how long it is
across = 66;      // how thick it is across
tip = 58;         // how long the sharpened end is
band = 22;        // how wide the silver band is
cloth = 2.5;      // how thick the cloth is
r = across/2; body = length - tip - band - 24; x0 = -length/2;
module tube(x, l) translate([x, 0, r]) rotate([0, 90, 0]) difference() { cylinder(r = r, h = l); translate([0, 0, -1]) cylinder(r = r - cloth, h = l + 2); }
module zip_gap(o) translate([x0 + tip + 12, -5 - o, across - 8]) cube([body - 24, 10 + 2*o, 20]);
piece("lead", "felt", "#2b2d42") translate([x0, 0, r]) rotate([0, 90, 0]) rotate_extrude() polygon([[0, 0], [4, 1], [r*0.3, tip*0.27], [0, tip*0.27]]);
piece("point", "cotton", "#f0d3a2") translate([x0 + tip*0.27, 0, r]) rotate([0, 90, 0]) difference() { cylinder(r1 = r*0.3, r2 = r, h = tip*0.73); translate([0, 0, cloth]) cylinder(r1 = r*0.3 - 1, r2 = r - cloth, h = tip*0.73); }
piece("body", "cotton", "#f6b915") difference() { tube(x0 + tip, body); zip_gap(0); }
piece("band", "cotton", "#b9bec5") tube(x0 + tip + body, band);
piece("rubber end", "felt", "#ef7a85") translate([x0 + tip + body + band, 0, r]) rotate([0, 90, 0]) rotate_extrude() polygon([[0, 0], [r, 0], [r, 14], [r - 3, 20], [r - 9, 24], [0, 24]]);
piece("zip", "bought", "#e4572e") translate([x0 + tip + 12, 0, across - 4.5]) { translate([0, -5, 0]) cube([body - 24, 10, 3]); for (i = [0 : 20]) translate([4 + i*(body - 36)/20, -2.5, 2]) cube([3.5, 5, 3]); translate([10, -5, 2]) cube([14, 10, 5]); translate([-8, -3.5, 5]) cube([24, 7, 2]); }
