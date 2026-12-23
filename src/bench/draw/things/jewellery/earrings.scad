// Earrings
// also: pair of earrings, dangly earrings, drop earrings, wooden earrings, rainbow earrings
// Two little painted rainbows that hang from wire hooks. They come on a card, ready to give away.
place("hand");
card_width = 72;  // how wide the card is
card_height = 96; // how high the card is
rainbow = 24;     // how wide each rainbow is
bands = 3;        // how many bands each rainbow has
thick = 3;        // how thick the wood is
wire = 1.2;       // how thick the wire is
hook = 7; x = card_width/4; z = card_height*0.72; r = rainbow/2; b = r*0.78/bands; low = z - hook - 9 - r;
piece("card", "card", "#fbf6ea") rotate([90, 0, 0]) linear_extrude(1) translate([0, card_height/2]) difference() { offset(5) square([card_width - 10, card_height - 10], center = true); translate([0, card_height/2 - 11]) offset(3) square([16, 2], center = true); }
piece("coloured strip", "card", "#2a9d8f") translate([-card_width/2, -2, 6]) cube([card_width, 1, 10]);
colours = ["#e4572e", "#f3a712", "#2a9d8f", "#5a4fcf", "#e4572e"];
for (s = [-1, 1]) translate([s*x, 0, 0]) {
  piece("hook", "bought", "#c9a227") translate([0, -hook/2 - 0.5, z]) rotate([0, 90, 0]) rotate([0, 0, 0]) { rotate_extrude(angle = 180) translate([hook/2, 0]) circle(d = wire); }
  piece("wire", "bought", "#c9a227") { translate([0, -hook - 0.5, z - hook]) cylinder(d = wire, h = hook + 0.5); translate([0, -hook - 0.5, z - hook - 1.5]) sphere(d = 4.5); translate([0, -hook - 0.5, z - hook - 6]) rotate([0, 90, 0]) rotate_extrude() translate([2.6, 0]) circle(d = wire); }
  for (k = [0 : bands - 1]) piece("rainbow band", "plywood", colours[k%5]) translate([0, -hook - 0.5 + thick/2, low]) rotate([90, 0, 0]) linear_extrude(thick) intersection() { difference() { circle(r = r - k*b); circle(r = r - (k + 1)*b); } translate([-r, 0]) square([2*r, r]); }
}
