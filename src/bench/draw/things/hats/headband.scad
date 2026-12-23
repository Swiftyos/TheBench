// Headband
// also: hairband, alice band, bow headband, hair hoop
// A springy band covered in padded cloth that sits over the head from ear to ear, with a big bow on one side.
place("body");
wide = 132;       // how wide it is from ear to ear
height = 125;     // how high it is
pad = 26;         // how wide the padded band is
puff = 13;        // how thick the padding is
bow = 105;        // how wide the bow is
a = wide/2;
module arch(o) hull() { translate([0, height - a]) circle(r = a + o); translate([0, a*0.5]) scale([0.93, 1]) circle(r = a + o); }
module strip(o0, o1, w) rotate([90, 0, 0]) linear_extrude(w, center = true) difference() { arch(o1); arch(o0); translate([-a*2, -a*2]) square([a*4, a*2]); }
piece("hoop", "printed plastic", "#f4efe2") strip(0, 2, pad*0.5);
piece("padded cover", "velvet", "#d1495b") { strip(2, 2 + puff*0.45, pad); strip(2, 2 + puff, pad*0.55); }
for (s = [-1, 1]) piece("end cap", "leather", "#7a2b3a") translate([s*a*0.93 + s*4, 0, 0]) difference() { translate([0, 0, 8]) cube([16, pad*1.1, 16], center = true); translate([s*-4, 0, 0]) translate([-s*a*0.93, 0, 0]) { strip(0, 2, pad*0.5); strip(2, 2 + puff*0.45, pad); strip(2, 2 + puff, pad*0.55); } }
piece("bow", "velvet", "#f2b134") rotate([0, -38, 0]) translate([0, 0, 0]) translate([0, 0, height - (height - a)*(1 - cos(38)) + puff + 3]) {
  for (s = [-1, 1]) hull() { sphere(r = 8); translate([s*bow*0.4, 0, 6]) scale([0.45, 1.25, 0.8]) sphere(r = bow*0.21); }
  scale([0.9, 1.3, 1]) sphere(r = 13); }
