// Basket bag
// also: straw bag, market basket, woven bag, beach basket, french basket
// A soft basket woven from thick straw, with a wide mouth, two leather handles and a bright pom-pom.
place("floor");
width = 420;      // how wide the mouth is
height = 260;     // how high the basket is
depth = 230;      // how deep the mouth is, front to back
rows = 13;        // how many rows of weaving there are
handle = 210;     // how high the handles stand
pompom = 58;      // how big the pom-pom is
straw = 5;        // how thick the straw is
holds(6, "shopping", "bottom");
a = width/2; b = depth/2; step = height/rows; n = 72; straws = ["#e3c07e", "#cfa45c"]; coral = "#e4572e"; teal = "#1f8a8c";
function out(z) = 0.66 + 0.34*pow(z/height, 0.6);
/* One row of weaving: it goes in and out round the upright straws, and the next row goes the other way. */
module row(i, o) { k = (out((i + 0.5)*step)); polygon([for (q = [0 : n - 1]) let(t = q*360/n, w = (q%4 < 2 ? 1 : -1)*(i%2 ? 1 : -1)*1.5) [(a*k + w + o)*cos(t), (b*k + w + o)*sin(t)]]); }
for (i = [0 : rows - 1]) piece(i == rows - 3 ? "coral row" : i == rows - 5 ? "teal row" : "woven row", "straw cloth", i == rows - 3 ? coral : i == rows - 5 ? teal : straws[i%2]) translate([0, 0, i*step]) linear_extrude(step) difference() { row(i, 0); row(i, -straw); }
piece("bottom", "straw cloth", straws[1]) linear_extrude(straw) difference() { row(0, -straw - 0.01); }
piece("rim", "leather", "#7a4526") translate([0, 0, height]) linear_extrude(7) difference() { scale([1, b/a]) circle(r = a + 2); scale([1, (b - straw - 2)/(a - straw - 2)]) circle(r = a - straw - 2); }
grip = width*0.21; zp = height*0.8; yk = b*out(zp)*sqrt(1 - pow(grip/(a*out(zp)), 2));
for (s = [-1, 1]) {
  /* The handle: two straight ends and a half circle, bent over a little towards the middle. */
  piece("handle", "leather", "#7a4526") translate([0, s*(yk + 6.5), zp - 40]) rotate([s*5, 0, 0]) rotate([90, 0, 0]) linear_extrude(7, center = true) difference() { hull() { translate([0, handle + height*0.2 + 40 - grip]) circle(r = grip + 9); translate([-grip - 9, 0]) square([2*grip + 18, 1]); } hull() { translate([0, handle + height*0.2 + 40 - grip]) circle(r = grip - 9); translate([-grip + 9, -1]) square([2*grip - 18, 1]); } }
}
piece("cord", "rope", coral) hull() { translate([-grip - 4, -yk - 13, zp + 8]) sphere(d = 5); translate([-grip - 14, -yk - 26, zp - 62]) sphere(d = 5); }
piece("pom-pom", "yarn", coral) translate([-grip - 18, -yk - 12 - pompom*0.5, zp - 62 - pompom*0.42]) sphere(d = pompom);
