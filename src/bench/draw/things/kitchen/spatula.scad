// Spatula
// also: fish slice, turner, egg flipper, pancake turner
// A thin steel blade with slots, bent up to a wooden handle, for sliding under food and turning it over.
place("hand");
length = 330;     // how long it is
blade_width = 82; // how wide the blade is
blade_length = 105; // how long the blade is
slots = 4;        // how many slots there are
steel = 2;        // how thick the steel is
grip = 26;        // how wide the handle is
rise = 34;        // how high the handle sits above the blade
front = -length/2; bend = front + blade_length + 45; start = front + blade_length + 75;
module tab(y, w, z) translate([-w/2, y, z]) cube([w, 1, steel]);
piece("blade", "steel", "#c3c8ce") {
  linear_extrude(steel) difference() {
    hull() { for (s = [-1, 1]) translate([s*(blade_width/2 - 9), front + 9]) circle(r = 9); translate([-blade_width*0.36, front + blade_length - 1]) square([blade_width*0.72, 1]); }
    for (i = [0 : slots - 1]) translate([(i - (slots - 1)/2)*blade_width*0.7/slots, 0]) hull() { translate([0, front + 26]) circle(d = 7); translate([0, front + blade_length - 20]) circle(d = 7); }
  }
  hull() { tab(front + blade_length - 1, blade_width*0.72, 0); tab(front + blade_length + 16, 18, 4); }
  hull() { tab(front + blade_length + 16, 18, 4); tab(start, 13, rise); }
  hull() { tab(start, 13, rise); tab(length/2 - 46, 13, rise + 8); }
}
piece("handle", "hardwood", "#7a4326") difference() {
  hull() { translate([0, start + 14, rise + 1.5]) scale([0.8, 1, 0.75]) sphere(d = grip); translate([0, length*0.2, rise + 5]) scale([1, 1, 0.8]) sphere(d = grip); translate([0, length/2 - grip/2, rise + 8]) scale([0.9, 1, 0.75]) sphere(d = grip); }
  translate([0, length/2 - 16, 0]) cylinder(d = 8, h = 200);
}
for (y = [start + 40, start + 95]) piece("brass rivet", "bought", "#d9a62e") translate([0, y, rise - grip*0.32]) cylinder(d = 7, h = grip*0.95);
