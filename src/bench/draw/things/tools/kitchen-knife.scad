// Kitchen knife
// also: chef's knife, cook's knife, chopping knife, vegetable knife
// The steel runs right through to the end of the handle, between two pieces of wood held by brass pins. The curved edge rocks as you chop.
place("hand");
length = 330;     // how long it is
blade = 200;      // how long the blade is
deep = 46;        // how deep the blade is
steel = 2;        // how thick the steel is
grip = 28;        // how deep the handle is
wood = 9;         // how thick the wood on each side is
yt = -length/2; yh = yt + blade; e = length/2; top = deep/2;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module handle(g) offset(4) offset(-4 - g) polygon([[yh, top - 2], [yh, top - grip + 1], [yh + 38, top - grip*0.86], [e - 34, top - grip], [e - 6, top - grip - 5], [e, top - grip + 3], [e, top - 9], [e - 30, top - 3]]);
piece("blade", "steel", "#ccd2d8") difference() {
  side(steel) { polygon(concat([[yh + 8, top], [yh + 8, top - grip*0.8], [yh, top - grip*0.9], [yh - 4, -deep/2], [yh - 30, -deep/2]], [for (i = [0 : 12]) let (t = i/12) [yh - 30 - (blade - 30)*t, -deep/2 + (deep*0.93)*pow(t, 2.6)]], [[yt + blade*0.3, top]])); handle(0.8); }
  for (s = [-1, 1]) side(0) children();
}
for (s = [-1, 1]) piece("handle side", "hardwood", "#6b3f26") translate([s*(steel + wood)/2, 0, 0]) { side(wood) handle(0); fillet(3.5, s > 0 ? "right" : "left"); }
for (t = [0.16, 0.5, 0.84]) piece("brass pin", "brass", "#d9b34a") translate([0, yh + 6 + (length - blade - 14)*t, top - grip*0.5]) rotate([0, 90, 0]) cylinder(d = 6, h = steel + 2*wood + 0.6, center = true);
