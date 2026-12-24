// Notebook
// also: hand bound book, journal, sketchbook, diary, bound book
// Folded sheets sewn into bundles, between two stiff covers wrapped in cloth. A ribbon marks your page.
place("desk");
width = 150;      // how wide the covers are
height = 210;     // how high the covers are
pages = 18;       // how thick the paper block is
cover = 3;        // how thick the covers are
corner = 34;      // how big the leather corners are
band = 38;        // how wide the leather on the spine is
w = width; h = height; c = cover; T = pages + 2*c; m = 4; blue = "#1f4e79"; tan_ = "#a8552a"; x = -w/2;
piece("back cover", "cardboard", blue) translate([x, -h/2, 0]) cube([w, h, c]);
piece("bundles of paper", "bought", "#f7efda") translate([x + 2, -h/2 + m, c]) { cube([w - m - 2, h - 2*m, pages]); }
piece("spine", "leather", tan_) translate([x - 2, -h/2, 0]) cube([2, h, T]);
for (k = [0 : 4]) piece("raised band", "leather", "#8a4220") translate([x - 2, -h/2 + h*(k + 0.5)/5 - 4, 1]) rotate([-90, 0, 0]) intersection() { translate([0, -T/2, 0]) scale([0.25, 1, 1]) cylinder(d = T - 2, h = 8); translate([-20, -T, 0]) cube([20, 2*T, 8]); }
opens([x, 0, T], [0, 1, 0], by = -165) {
  piece("front cover", "cardboard", blue) translate([x, -h/2, c + pages]) cube([w, h, c]);
  piece("spine leather", "leather", tan_) translate([x - 2, -h/2, T]) cube([band + 2, h, 2]);
  for (s = [-1, 1]) piece("corner leather", "leather", tan_) translate([w/2, s*h/2, T]) linear_extrude(2) polygon([[0, 0], [-corner, 0], [0, -s*corner]]);
  translate([band/2, h*0.14, T]) { piece("label", "paper", "#f7efda") linear_extrude(0.6) difference() { square([84, 46], center = true); for (a = [-1, 1], b = [-1, 1]) translate([a*42, b*23]) circle(r = 6); } piece("title", "paper", "#26221e") translate([0, -7, 0.6]) linear_extrude(0.6) text("NOTES", size = 15, halign = "center"); }
}
piece("ribbon", "ribbon", "#e4372e") translate([w*0.18, -h/2 - 44, c]) { translate([0, 0, pages*0.5]) cube([7, 44 + m + 0.2, 1]); translate([0, 0, pages*0.5 - 0.01]) linear_extrude(1) polygon([[0, 0], [7, 0], [7, -8], [3.5, -2], [0, -8]]); }
