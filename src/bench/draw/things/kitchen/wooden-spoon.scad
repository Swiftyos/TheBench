// Wooden spoon
// also: stirring spoon, cooking spoon, carved spoon, serving spoon
// A long-handled spoon carved from one piece of wood, for stirring a hot pot without scratching it.
place("hand");
length = 310;     // how long it is
bowl_width = 64;  // how wide the bowl is
bowl_length = 92; // how long the bowl is
deep = 24;        // how deep the bowl is
handle = 15;      // how thick the handle is
wall = 5;         // how thick the wood round the bowl is
y0 = -length/2 + bowl_length/2; end = length/2;
grip = [[y0 + bowl_length*0.38, -4, 24, 9], [y0 + bowl_length*0.52, -1, 18, 13], [y0 + bowl_length*0.75, 4, handle, handle*0.95], [end*0.2, 9, handle*0.92, handle*0.85], [end*0.7, 12, handle*1.15, handle*0.8], [end - 14, 12, handle*1.6, handle*0.75]];   // along the handle: where, how high, how wide, how thick
module knot(p) translate([0, p[0], p[1]]) scale([p[2]/20, 0.5, p[3]/20]) sphere(d = 20);
translate([0, 0, deep]) piece("spoon", "hardwood", "#c08a50") difference() {
  union() {
    intersection() { translate([0, y0, 0]) scale([bowl_width/2, bowl_length/2, deep]) sphere(r = 1); translate([0, y0, -deep]) cube([bowl_width*2, bowl_length*2, deep*2], center = true); }
    for (i = [0 : len(grip) - 2]) hull() { knot(grip[i]); knot(grip[i + 1]); }
  }
  translate([0, y0, 0.5]) scale([bowl_width/2 - wall, bowl_length/2 - wall, deep - wall]) sphere(r = 1);
}
