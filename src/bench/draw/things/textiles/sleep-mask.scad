// Sleep mask
// also: eye mask, sleeping mask, travel mask, blindfold, night mask
// A soft padded mask that keeps the light out, with a dip for the nose, sewn eyelashes and a stretchy strap.
place("body");
wide = 205;       // how wide it is
high = 92;        // how high it is
head = 165;       // how wide the head is
nose = 34;        // how high the dip for the nose is
strap = 20;       // how wide the strap is
padding = 5;      // how thick the padding is
cloth = 2;        // how thick the cloth is
R = head*0.56; z0 = high/2; lilac = "#7d6bb0"; navy = "#2b2f55";
module shape(o) offset(o) offset(12) offset(-12) difference() { hull() { for (s = [-1, 1]) translate([s*(wide*0.27), 0]) scale([1.06, 1]) circle(r = high/2); } translate([0, -high/2 - 4]) scale([0.72, 1]) circle(r = nose + 4); }
/* The flat shape is wrapped round the front of the head. */
module skin(a, b) translate([0, R, 0]) difference() { cylinder(r = R + b, h = 3*high, center = true); cylinder(r = R + a, h = 4*high, center = true); }
module flat(a, b) translate([0, 0, z0]) intersection() { skin(a, b); rotate([90, 0, 0]) linear_extrude(R*1.2, center = true) children(); }
t = cloth + padding;
piece("lining", "cotton", "#fbf4ea") flat(0, cloth) shape(0.01);
piece("padding", "foam", "#dfe3ee") flat(cloth, t) shape(-5);
piece("front", "silk", lilac) { flat(t, t + cloth) shape(0.01); flat(cloth, t + 0.01) difference() { shape(0.01); shape(-5); } }
/* Two closed eyes, each a curved line with five lashes. */
for (s = [-1, 1]) piece("eyelashes", "yarn", navy) flat(t + cloth, t + cloth + 2) translate([s*wide*0.25, 6]) { difference() { circle(r = 27); circle(r = 23.5); translate([-40, -7]) square([80, 60]); } for (a = [-56, -28, 0, 28, 56]) rotate(a) translate([-1.6, -37]) square([3.2, 12]); }
ry = head*0.62;
piece("strap", "canvas", navy) translate([0, 0, z0 - strap/2]) linear_extrude(strap) difference() { translate([0, ry]) scale([1, ry/(R + 2)]) circle(r = R + 2); translate([0, ry]) scale([1, (ry - cloth)/(R + 2 - cloth)]) circle(r = R + 2 - cloth); translate([-wide, -20]) square([2*wide, 20 + R*0.62]); }
piece("strap slider", "bought", "#c9ced4") translate([-R*0.5, ry*1.9, z0]) rotate(28) difference() { cube([14, 7, strap + 8], center = true); cube([20, cloth + 0.6, strap + 1], center = true); }
