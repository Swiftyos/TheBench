// Cutting board
// also: chopping board, bread board, butcher block, wooden board
// Strips of light and dark wood glued side by side into one thick slab, with a groove that catches the juice and a hole to hang it by.
place("desk");
length = 420;     // how long it is
width = 270;      // how wide it is
thick = 27;       // how thick it is
strips = 9;       // how many strips there are
corner = 26;      // how round the corners are
groove = 9;       // how wide the groove is
holds(5, "a loaf and a knife", "strip");
strip = width/strips;
module slab(in, r) offset(r) square([length - 2*in - 2*r, width - 2*in - 2*r], center = true);
for (i = [0 : strips - 1]) piece("strip", "hardwood", i % 2 == 0 ? "#d9a866" : "#7a4326") difference() {
  intersection() { linear_extrude(thick) slab(0, corner); translate([-length/2, -width/2 + i*strip, 0]) cube([length, strip, thick]); }
  translate([0, 0, thick - 4]) linear_extrude(5) difference() { slab(16, corner - 10); slab(16 + groove, corner - 18); }
  translate([length/2 - 58, 0, -1]) cylinder(d = 22, h = thick + 2);
}
