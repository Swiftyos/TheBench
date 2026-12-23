// Bottle cover
// also: water bottle sleeve, bottle bag, bottle holder, bottle carrier, insulated bottle cover
// A padded sleeve that keeps a drink cold. A cord pulls the top shut, and a strap lets you carry it over your shoulder.
place("hung");
bottle = 76;      // how wide the bottle is
high = 200;       // how high the sleeve is
padding = 7;      // how thick the padding is
strap = 25;       // how wide the strap is
strap_height = 330; // how far the strap rises above the sleeve
quilt = 34;       // how far apart the quilted lines are
cloth = 3;        // how thick the outside cloth is
r = bottle/2; ri = r + 1; rp = ri + padding; ro = rp + cloth; blue = "#24527a"; sun = "#f4a62a"; steel = "#cfd6db"; zb = 4 + cloth;
module tube(a, b, h) difference() { cylinder(r = b, h = h); translate([0, 0, -1]) cylinder(r = a, h = h + 2); }
holds(1, "a full bottle", "outside");
piece("outside", "canvas", blue) { cylinder(r = ro, h = cloth); translate([0, 0, cloth]) tube(rp, ro, high - cloth); }
piece("padding", "foam", "#dfe7ec") translate([0, 0, cloth]) tube(ri, rp, high - cloth - 14);
/* The quilted lines go round and up the sleeve both ways. */
piece("quilted lines", "canvas", "#5b8fb9") translate([0, 0, 16]) for (t = [-1, 1], i = [0 : 7]) rotate(i*45) linear_extrude(high - 52, twist = t*(high - 52)/ro*57.3*45/quilt*0.75, slices = 20) translate([ro + 0.6, 0]) square([1.3, 3], center = true);
piece("bound edge", "cotton", sun) translate([0, 0, high]) tube(ri + 0.5, ro + 1.5, 3);
piece("bottom band", "cotton", sun) translate([0, 0, 0.5]) tube(ro, ro + 1.6, 12);
/* The strap goes up one side, round the neck, and down the other. */
module loop(o) hull() { translate([0, high + strap_height - ro*1.6]) scale([1, 1.2]) circle(r = ro*1.25 + o); translate([-ro - o, high*0.45]) square([2*ro + 2*o, 1]); }
piece("strap", "canvas", sun) difference() { rotate([90, 0, 0]) linear_extrude(strap, center = true) difference() { loop(cloth); loop(0); translate([-200, 0]) square([400, high*0.45 + 1]); } cylinder(r = ro + 1.6, h = high + 3); }
piece("strap slider", "bought", "#26282b") translate([-ro*1.2 - 2, 0, high + strap_height*0.5]) difference() { cube([13, strap + 12, 34], center = true); translate([0.5, 0, 0]) cube([9, strap + 2, 40], center = true); }
piece("bottle", "bought", steel) translate([0, 0, zb - 4]) { cylinder(r = r, h = high + 6); translate([0, 0, high + 6]) cylinder(r1 = r, r2 = r*0.66, h = 22); }
piece("bottle cap", "bought", "#26282b") translate([0, 0, zb - 4 + high + 28]) { cylinder(r = r*0.7, h = 26); translate([0, 0, 26]) cylinder(r1 = r*0.7, r2 = r*0.6, h = 5); }
