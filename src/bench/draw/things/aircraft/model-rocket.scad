// Model rocket
// also: hobby rocket, rocket kit, cardboard rocket, solid fuel rocket
// A cardboard tube with a pointed nose and fins that keep it straight. A small bought engine sends it up, then pushes the nose off so a parachute can open.
place("outside");
length = 520;     // how long the body tube is
across = 54;      // how wide the body tube is
nose = 130;       // how long the nose is
fins = 4;         // how many fins there are
reach = 74;       // how far the fins stick out
root = 120;       // how tall the fins are where they join
drop = 40;        // how far the fins reach below the tube, so it stands on them
r = across/2; w = 3; z0 = drop;
piece("body tube", "cardboard", "#f7f5ef") translate([0, 0, z0]) difference() { cylinder(r = r, h = length); translate([0, 0, -1]) cylinder(r = r - w, h = length + 2); }
piece("stripe", "paper", "#1f5fbf") translate([0, 0, z0 + length*0.62]) difference() { cylinder(r = r + 0.6, h = length*0.13); translate([0, 0, -1]) cylinder(r = r, h = length); }
piece("nose cone", "printed plastic", "#e0342b") translate([0, 0, z0 + length]) union() {
  rotate_extrude() polygon(concat([[0, 0]], [for (i = [0 : 12]) [r*pow(1 - pow(i/12, 1.7), 0.75), nose*i/12]]));
  translate([0, 0, -34]) difference() { cylinder(r = r - w, h = 34); translate([0, 0, -1]) cylinder(r = r - w - 3, h = 33); }
}
for (i = [0 : fins - 1]) rotate(45 + i*360/fins) piece("fin", "plywood", "#e0342b") translate([r, 0, z0]) rotate([90, 0, 0]) linear_extrude(3, center = true) polygon([[0, 14], [0, root + 14], [reach*0.86, 26], [reach, -drop], [reach*0.62, -drop]]);
piece("engine tube", "cardboard", "#b98a57") translate([0, 0, z0 - 4]) difference() { cylinder(d = 24, h = 100); translate([0, 0, -1]) cylinder(d = 18, h = 102); }
for (z = [6, 76]) piece("centring ring", "plywood", "#d8b27a") translate([0, 0, z0 + z]) difference() { cylinder(r = r - w, h = 3); translate([0, 0, -1]) cylinder(d = 24, h = 5); }
piece("rocket engine", "bought", "#8a5a33") translate([0, 0, z0 - 10]) difference() { cylinder(d = 18, h = 74); translate([0, 0, -1]) cylinder(d1 = 9, d2 = 4, h = 12); }
for (k = [0.16, 0.56]) piece("launch lug", "cardboard", "#c9ccd0") translate([0, -r - 4, z0 + length*k]) difference() { cylinder(d = 8, h = 42); translate([0, 0, -1]) cylinder(d = 6, h = 44); }
piece("parachute", "cloth", "#ffb02e") translate([0, 0, z0 + length*0.52]) cylinder(d = across - 2*w - 4, h = length*0.26);
piece("shock cord", "rope", "#f2c230") translate([0, 0, z0 + length*0.77]) cylinder(d = 5, h = length*0.23 - 33);
