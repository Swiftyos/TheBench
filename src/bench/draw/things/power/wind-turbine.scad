// Wind turbine
// also: wind generator, small windmill, wind power generator, home wind turbine
// The wind pushes the blades round and they spin a generator. The tail keeps it facing the wind, and the battery at the bottom stores the power.
place("outside");
tower = 1500;     // how high the tower is
blade = 460;      // how long the blades are
blades = 3;       // how many blades there are
chord = 92;       // how wide the blades are
tail = 520;       // how long the tail is
foot = 620;       // how far the feet reach
pole = 48; zt = tower + 88; hub = 96; yh = -160;
piece("tower", "steel", "#dfe3e6") translate([0, 0, 69]) difference() { cylinder(d = pole, h = tower - 69); translate([0, 0, -1]) cylinder(d = pole - 6, h = tower); }
piece("foot beam", "wood", "#c99a62") translate([0, 0, 34.5]) cube([2*foot, 69, 69], center = true);
for (s = [-1, 1]) piece("foot beam", "wood", "#c99a62") translate([0, s*(foot/2 + 17.25), 34.5]) cube([69, foot - 34.5, 69], center = true);
for (a = [0 : 90 : 270]) piece("brace", "steel", "#8a8d90") rotate(a) hull() { translate([foot - 70, 0, 72]) cylinder(d = 16, h = 6); translate([pole/2 + 4, 0, tower*0.4]) cylinder(d = 16, h = 16); }
piece("tower collar", "bought", "#ff5a3d") translate([0, 0, tower*0.4 - 10]) difference() { cylinder(d = pole + 24, h = 40); translate([0, 0, -1]) cylinder(d = pole, h = 60); }
piece("turning head", "bought", "#3a3f47") { translate([0, 0, tower]) cylinder(d = pole + 14, h = 30); translate([0, 0, tower - 40]) cylinder(d = pole - 6.4, h = 60); }
turns([0, 0, 0], [0, 0, 1]) { piece("motor", "bought", "#f5f2ea") translate([0, 0, zt]) rotate([90, 0, 0]) { translate([0, 0, -80]) cylinder(d = 104, h = 190, $fn = 40); translate([0, 0, -100]) cylinder(d1 = 60, d2 = 104, h = 21, $fn = 40); translate([0, -52, 0]) cube([70, 24, 90], center = true); }
  piece("tail boom", "aluminium", "#c3c8cc") translate([0, 92, zt]) rotate([-90, 0, 0]) difference() { cylinder(d = 25, h = tail - 60); translate([0, 0, 12]) cylinder(d = 22, h = tail); }
  piece("tail fin", "plywood", "#ff5a3d") translate([-3, 92, zt]) rotate([90, 0, 90]) linear_extrude(6) polygon([[tail - 210, 8], [tail - 60, 190], [tail + 90, 190], [tail + 40, 0], [tail + 90, -120], [tail - 60, -120], [tail - 210, -8]]);
  turns([0, 0, zt], [0, 1, 0]) translate([0, yh, zt]) { piece("hub", "bought", "#ff5a3d") rotate([90, 0, 0]) { translate([0, 0, -34]) cylinder(d = hub, h = 48, $fn = 40); translate([0, 0, 14]) scale([1, 1, 0.8]) sphere(d = hub); translate([0, 0, -56]) cylinder(d = 24, h = 24); }
    for (i = [0 : blades - 1]) piece("blade", "wood", "#fbf8f0") rotate([0, i*360/blades + 14, 0]) translate([0, 8, hub/2 - 8]) { rotate(24) linear_extrude(blade, twist = 20, scale = 0.5, slices = 8) polygon([[-chord*0.34, 0], [-chord*0.24, 9], [chord*0.1, 11], [chord*0.66, 2], [chord*0.66, -2], [-chord*0.24, -5]]); } } }
translate([foot*0.44, -34.5, 69]) { piece("control box", "printed plastic", "#2f8f8b") difference() { translate([-80, -6, 0]) cube([160, 76, 150]); translate([-77, -3.4, 3]) cube([154, 90, 144]); }
  piece("box door", "printed plastic", "#f5f2ea") translate([-80, 70, 0]) cube([160, 3, 150]);
  piece("battery pack", "bought", "#3d6fb5") translate([-30, 27.6, 53]) cube([70, 62, 90], center = true); piece("charger board", "bought", "#1f6f4a") translate([44, 11.6, 54]) cube([50, 30, 94], center = true);
  piece("display", "bought", "#8fd0f0") translate([-30, -6, 112]) difference() { cube([84, 12, 38], center = true); translate([0, -4, -10]) rotate([90, 0, 0]) linear_extrude(4) text("12 V", size = 20, halign = "center"); }
  piece("LED", "bought", "#7be07b") translate([44, -6, 116]) rotate([90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 10, h = 7); sphere(d = 10); } }
