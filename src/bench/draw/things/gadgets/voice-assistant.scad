// Voice assistant
// also: smart speaker, talking assistant, voice-controlled speaker, talking helper
// Say its name and the ring of light on top shows that it's listening. It hears you with two small microphones and answers through the speaker inside.
place("desk");
width = 100;      // how wide it is
height = 150;     // how high it is
slots = 30;       // how many slots there are
ring = 7;         // how wide the ring of light is
wall = 2.4;       // how thick the walls are
base = 16;        // how high the base is
r = max(width, 92)/2; h = max(height, 128); zt = h - 16; zs = base + 46; n = 60;
piece("base", "printed plastic", "#2b3a55") difference() { union() { cylinder(r1 = r - 4, r2 = r, h = 5, $fn = n); translate([0, 0, 5]) cylinder(r = r, h = base - 5, $fn = n); } translate([0, 0, 3.2]) cylinder(r = r - wall, h = base, $fn = n); }
piece("grille", "printed plastic", "#58b0a6") translate([0, 0, base]) difference() { cylinder(r = r, h = zt - base, $fn = n); translate([0, 0, -1]) cylinder(r = r - wall, h = h, $fn = n); for (i = [0 : slots - 1]) rotate(i*360/slots + 6) translate([r, 0, (zt - base)/2]) cube([16, PI*r/slots, zt - base - 18], center = true); }
piece("speaker shelf", "printed plastic", "#2b3a55") translate([0, 0, zs]) difference() { cylinder(r = r - wall, h = 3, $fn = n); translate([0, 0, -1]) cylinder(d = 58, h = 9, $fn = 40); }
piece("speaker", "bought", "#33373d") translate([0, 0, zs - 24]) { cylinder(d = 34, h = 16); translate([0, 0, 15]) cylinder(d1 = 34, d2 = 57, h = 10, $fn = 40); translate([0, 0, 24.5]) difference() { cylinder(d = 57.6, h = 6, $fn = 40); translate([0, 0, 2]) cylinder(d1 = 20, d2 = 52, h = 5, $fn = 40); } }
piece("top", "printed plastic", "#f5f2ea") translate([0, 0, zt]) difference() { union() { cylinder(r = r, h = 10, $fn = n); translate([0, 0, 10]) cylinder(r1 = r, r2 = r - 5, h = 6, $fn = n); } translate([0, 0, -1]) cylinder(r = r - wall, h = 13.6, $fn = n); translate([0, 0, 12.5]) difference() { cylinder(r = r - 9, h = 9, $fn = n); translate([0, 0, -1]) cylinder(r = r - 9 - ring, h = 20, $fn = n); } for (s = [-1, 1]) translate([s*(r - 24 - ring), 0, 0]) cylinder(d = 2.4, h = 40); }
piece("LED ring", "bought", "#4fd8ff") translate([0, 0, zt + 11.5]) difference() { cylinder(r = r - 9, h = 5, $fn = n); translate([0, 0, -1]) cylinder(r = r - 9 - ring, h = 9, $fn = n); }
for (s = [-1, 1]) piece("microphone", "bought", "#26282c") translate([s*(r - 24 - ring), 0, zt + 9.6]) cylinder(d = 9, h = 3);
piece("button", "bought", "#ff7a3d") translate([0, 0, h]) { translate([0, 0, -9]) cylinder(d = 12, h = 9.4); cylinder(d = 16, h = 1.6); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, 0, 3.2 + 5]) cube([54, 50, 10], center = true);
piece("USB socket", "bought", "#8a8d90") translate([0, r - 6, 3.2 + 4]) cube([9, 11, 4], center = true);
