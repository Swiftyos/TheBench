// Foam sword
// also: toy sword, costume sword, practice sword, larp sword, knight sword, play sword
// A soft sword for play: two layers of foam round a light core, with a leather grip, so it bends instead of hurting.
place("hand");
blade = 640;      // how long the blade is
wide = 54;        // how wide the blade is
foam = 10;        // how thick each layer of foam is
guard = 210;      // how wide the cross guard is
grip = 130;       // how long the grip is
pommel = 46;      // how big the pommel is
core = 15;        // how thick the core is
w = wide/2; y0 = -(blade + grip)/2 + grip + pommel/2; z = max(foam, pommel/2) + 0.01;
module outline(o) polygon([[-w + o, 0], [w - o, 0], [w*0.9 - o, blade - w*2.2 - o], [0, blade - o*2.4], [-w*0.9 + o, blade - w*2.2 - o]]);
translate([0, y0, z]) {
  for (f = [0, 1]) mirror([0, 0, f]) {
    piece("blade layer", "foam", "#d6dbe0") difference() { hull() { linear_extrude(0.5) outline(0); linear_extrude(foam) outline(w*0.42); } translate([0, blade*0.4, foam]) cube([w*0.5, blade*0.7, 5], center = true); rotate([-90, 0, 0]) translate([0, 0, -1]) cylinder(d = core, h = blade*0.86 + 1); }
    piece("groove", "foam", "#8f98a1") translate([-w*0.25, blade*0.05, foam - 2.5]) cube([w*0.5, blade*0.7, 1.5]);
    piece("guard", "foam", "#d4a72c") difference() { linear_extrude(foam*1.3) difference() { hull() { translate([-guard/2 + 14, -10]) circle(r = 15); translate([0, -16]) circle(r = 17); translate([guard/2 - 14, -10]) circle(r = 15); } } rotate([90, 0, 0]) translate([0, 0, -40]) cylinder(d = core, h = 100); translate([-w, 0, -1]) cube([wide, 40, foam*3]); }
  }
  piece("core", "wood", "#e2c08d") rotate([-90, 0, 0]) translate([0, 0, -grip - 34]) cylinder(d = core, h = grip + 34 + blade*0.86);
  piece("grip", "leather", "#7a3b20") rotate([90, 0, 0]) translate([0, 0, 33]) difference() { union() { cylinder(d = core + 12, h = grip); for (i = [0 : 7]) translate([0, 0, (i + 0.5)*grip/8]) rotate_extrude() translate([core/2 + 4, 0]) scale([1, 1.5]) circle(d = 7); } translate([0, 0, -1]) cylinder(d = core, h = grip + 2); }
  piece("pommel", "foam", "#d4a72c") translate([0, -33 - grip - pommel*0.42, 0]) difference() { sphere(d = pommel); translate([0, pommel*0.42 + 50, 0]) cube(100, center = true); rotate([-90, 0, 0]) cylinder(d = core, h = 100); }
}
