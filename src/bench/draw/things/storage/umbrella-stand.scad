// Umbrella stand
// also: umbrella holder, umbrella rack, cane stand, walking stick holder
// A slatted box with an open top for umbrellas, and a tray at the bottom that catches the drips.
place("floor");
size = 250;       // how wide it is
height = 480;     // how high it is
slats = 4;        // how many slats there are on each side
leg = 34;         // how thick the corner posts are
tray = 40;        // how deep the drip tray is
umbrellas = 2;    // how many umbrellas there are in it
holds(6, "wet umbrellas", "floor board");
t = 12; in = size - 2*leg; at = size/2 - leg/2; low = 50; pitch = in/slats; cols = ["#d1495b", "#2f6f8f", "#edae49"];
for (x = [-1, 1], y = [-1, 1]) piece("corner post", "hardwood", "#8f5a30") translate([x*at, y*at, 0]) { linear_extrude(height) offset(4) square(leg - 8, center = true); translate([0, 0, height]) cylinder(d1 = leg, d2 = leg*0.5, h = 10); }
for (a = [0 : 90 : 270]) rotate(a) {
  for (z = [low + 25, height - 40]) piece("rail", "hardwood", "#8f5a30") translate([0, -at, z]) cube([in, 18, 44], center = true);
  for (i = [0 : slats - 1]) piece("slat", "hardwood", "#c98f52") translate([(i - (slats - 1)/2)*pitch, -at, (low + 47 + height - 62)/2]) cube([pitch*0.5, t, height - 62 - low - 47], center = true);
}
piece("floor board", "plywood", "#d8b27a") translate([0, 0, low + 6]) cube([size - leg - 18 - 1, size - leg - 18 - 1, 12], center = true);
piece("drip tray", "steel", "#b8c0c4") translate([0, 0, low + 12]) difference() { linear_extrude(tray) offset(6) square(size - leg - 18 - 20, center = true); translate([0, 0, 1]) linear_extrude(tray) offset(5) square(size - leg - 18 - 20, center = true); }
for (i = [0 : umbrellas - 1]) piece("umbrella", "bought", cols[i % 3]) translate([(i - (umbrellas - 1)/2)*in*0.42, (i % 2 ? 1 : -1)*22, low + 13]) rotate([i % 2 ? -4 : 4, 0, i*70]) { cylinder(d1 = 6, d2 = 8, h = 70); translate([0, 0, 60]) cylinder(d1 = 14, d2 = 52, h = 470); translate([0, 0, 530]) cylinder(d1 = 52, d2 = 14, h = 40); translate([0, 0, 565]) cylinder(d = 11, h = 170); translate([28, 0, 735]) rotate([90, 0, 0]) for (k = [0 : 8]) rotate(k*20) translate([28, 0]) rotate([90, 0, 0]) cylinder(d = 16, h = 11, center = true); }
