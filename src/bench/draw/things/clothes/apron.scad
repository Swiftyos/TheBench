// Apron
// also: kitchen apron, bib apron, cooking apron, barbecue apron, craft apron
// A cloth that covers the chest and lap to keep clothes clean, with a strap round the neck, ties round the waist and a big pocket.
place("body");
length = 850;     // how long it is
width = 640;      // how wide the cloth is across the lap
bib = 260;        // how wide the bib at the top is
waist = 300;      // how far below the top the ties are
strap = 25;       // how wide the straps are
pocket = 190;     // how high the pocket is
cloth = 3;        // how thick the cloth is
r = 172; flat = 0.72; zw = length - waist; up = length + 190;
module body(o, z0 = -10) translate([0, 0, z0]) linear_extrude(length*2) scale([1, (r*flat + o)/(r + o)]) circle(r = r + o);
module shell(o0, o1) difference() { body(o1); body(o0, -20); }
module bent(w) { t = min(178, w/2/(r*0.87)*180/PI); scale([1, flat, 1]) rotate(-90) rotate([0, 0, 0]) linear_extrude(3*length, center = true) polygon(concat([[0, 0]], [for (i = [0 : 24]) let(q = -t + i*t/12) [r*3*cos(q), r*3*sin(q)]])); }
piece("apron", "linen", "#2f5d73") intersection() { shell(0, cloth); union() { intersection() { bent(width); translate([-500, -500, 0]) cube([1000, 1000, zw]); }
  translate([0, 0, zw]) rotate([90, 0, 0]) linear_extrude(400) { hull() { translate([-r - 9, -1]) square([2*r + 18, 2]); translate([-r*0.92, 40]) square([r*1.84, 1]); translate([-bib/2, waist*0.55]) square([bib, 1]); } translate([-bib/2, waist*0.5]) square([bib, waist*0.5]); } } }
piece("pocket", "linen", "#e9a13b") intersection() { shell(cloth, 2*cloth); translate([0, 0, zw - pocket - 60]) rotate([90, 0, 0]) linear_extrude(400) hull() { translate([-120, 30]) square([240, pocket - 30]); translate([-100, 0]) square([200, 10]); } }
piece("waist tie", "linen", "#e9a13b") translate([0, 0, zw - strap/2 - 14]) linear_extrude(strap) difference() { scale([1, (r*flat + cloth + 2)/(r + cloth + 2)]) circle(r = r + cloth + 2); scale([1, (r*flat + cloth)/(r + cloth)]) circle(r = r + cloth); }
piece("bow", "linen", "#e9a13b") translate([0, r*flat + cloth + 1, zw - 14]) { for (s = [-1, 1]) { hull() { translate([0, 8, 0]) sphere(r = 7); translate([s*58, 10, 12]) scale([0.5, 0.4, 1]) sphere(r = 20); } hull() { translate([s*3, 6, 0]) sphere(r = 5); translate([s*30, 14, -170]) cube([strap, 3, 6], center = true); } } translate([0, 8, 0]) sphere(r = 11); }
module neck(o) offset(o) hull() { translate([0, up - 75]) circle(r = 72); translate([-bib/2 + 20, length - 200]) square([bib - 40, 1]); }
piece("neck strap", "linen", "#e9a13b") intersection() { rotate([90, 0, 0]) linear_extrude(400, center = true) difference() { neck(strap/2); neck(-strap/2); translate([-bib/2 + 20 + strap/2, length - 300]) square([bib - 40 - strap, 296]); translate([-300, length - 330]) square([600, 290]); }
  rotate([90, 0, 90]) linear_extrude(400, center = true) difference() { polygon([[-r*flat - 2*cloth, length - 70], [-r*flat - 2*cloth, length - 8], [30, up + 60], [34, up + 60], [-r*flat + 0, length - 4], [-r*flat - cloth*0.9, length - 70]]); } }
