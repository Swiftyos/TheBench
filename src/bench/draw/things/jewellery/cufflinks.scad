// Cufflinks
// also: cuff links, shirt cufflinks, wedding cufflinks, wooden cufflinks
// A pair of round studs in a little box. Each joins the two sides of a shirt cuff: the post goes through, and the bar swings across to hold it.
place("desk");
face = 19;        // how wide the round fronts are
post = 17;        // how long the posts are
apart = 40;       // how far apart the two are
box_width = 92;   // how wide the box is
box_depth = 62;   // how deep the box is
box_height = 26;  // how high the box is
card = 2;         // how thick the card is
w = box_width; d = box_depth; h = box_height; pad = h - face*0.42; navy = "#22315a"; steel = "#d5dade"; z = pad + face/2;
piece("bottom", "card", navy) translate([-w/2, -d/2, 0]) cube([w, d, card]);
for (s = [-1, 1]) piece("front and back", "card", navy) translate([-w/2, s > 0 ? d/2 - card : -d/2, card]) cube([w, card, h - card]);
for (s = [-1, 1]) piece("side", "card", navy) translate([s > 0 ? w/2 - card : -w/2, -d/2 + card, card]) cube([card, d - 2*card, h - card]);
piece("pad", "foam", "#c8d4ea") translate([-w/2 + card, -d/2 + card, card]) cube([w - 2*card, d - 2*card, pad - card]);
opens([0, d/2, h], [1, 0, 0], 100) {
  piece("lid", "card", navy) translate([0, d/2, h]) rotate([-100, 0, 0]) translate([0, -d/2, 0]) difference() { translate([-w/2, -d/2, 0]) cube([w, d, 14]); translate([-w/2 + card, -d/2 + card, -1]) cube([w - 2*card, d - 2*card, 13]); }
}
for (s = [-1, 1]) translate([s*apart/2, -post*0.5, z]) rotate([0, 0, s*18]) rotate([-90, 0, 0]) {
  piece("rim", "bought", "#d9b13b") { difference() { cylinder(d = face, h = 4); translate([0, 0, -1]) cylinder(d = face - 4, h = 2.5); } }
  piece("wooden front", "plywood", "#7a4526") translate([0, 0, -1.5]) cylinder(d = face - 4, h = 3);
  piece("post", "bought", "#d9b13b") translate([0, 0, 4]) { cylinder(d1 = 9, d2 = 4, h = 4); cylinder(d = 4, h = post); translate([0, 0, post]) hull() for (t = [-1, 1]) translate([0, t*face*0.36, 0]) sphere(d = 5.5); }
}
