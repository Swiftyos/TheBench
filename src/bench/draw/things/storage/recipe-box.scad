// Recipe box
// also: recipe card box, index card box, card file, recipe holder
// A box of recipe cards with coloured tabs. The lid leans back, and a groove along its edge holds the card you're cooking from.
place("desk");
width = 178;      // how wide it is
depth = 140;      // how deep it is
height = 105;     // how high the box is
cards = 10;       // how many cards there are
board = 9;        // how thick the wood is
open = 98;       // how far the lid opens, degrees
holds(1, "two hundred cards", "loose card");
b = board; in = width - 2*b; di = depth - 2*b; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182", "#8f5aa0"]; ch = 102; cw = in - 6; lid = 27; wood = "#c98f52"; run = (di - 14)/cards;
piece("bottom", "plywood", "#d8b27a") translate([0, 0, 3]) cube([in, di, 6], center = true);
for (s = [-1, 1]) { piece("side", "plywood", wood) translate([s*(width - b)/2, 0, height/2]) cube([b, depth, height], center = true); piece(s < 0 ? "front" : "back", "plywood", wood) translate([0, s*(depth - b)/2, height/2]) cube([in, b, height], center = true); }
piece("name", "plywood", "#7a3f22") translate([0, -depth/2, height*0.5]) rotate([90, 0, 0]) linear_extrude(3) text("RECIPES", size = 19, halign = "center", valign = "center");
for (i = [0 : cards - 1]) piece("loose card", "bought", i % 2 ? "#fbf7ea" : cols[(i/2) % 5]) translate([0, -di/2 + 8 + i*run, 6]) rotate([90, 0, 0]) linear_extrude(1, center = true) { translate([-cw/2, 0]) offset(3) offset(-3) square([cw, ch - (i % 2 ? 6 : 0)]); if (i % 2 == 0) translate([-cw/2 + 4 + (i/2 % 4)*(cw - 40)/3, ch - 6]) offset(3) offset(-3) square([34, 17]); }
opens([0, depth/2, height], [1, 0, 0], by = open) translate([0, depth/2, height]) rotate([-open, 0, 0]) translate([0, -depth/2, 0]) {
  piece("lid", "plywood", wood) translate([0, 0, lid - b/2]) difference() { cube([width, depth, b], center = true); translate([0, -depth/2 + 22, b/2]) cube([width*0.8, 3, 8], center = true); }
  for (s = [-1, 1]) { piece("lid side", "plywood", wood) translate([s*(width - b)/2, 0, (lid - b)/2]) cube([b, depth, lid - b], center = true); piece("lid rail", "plywood", wood) translate([0, s*(depth - b)/2, (lid - b)/2]) cube([in, b, lid - b], center = true); }
}
