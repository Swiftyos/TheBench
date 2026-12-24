// Hand plane
// also: wooden hand plane, block plane, jack plane, wood plane
// A sharp iron held at an angle in a wooden block by a wedge. Pushed along a board, it shaves it flat.
place("desk");
length = 230;     // how long it is
iron = 45;        // how wide the blade is
height = 55;      // how high the body is
pitch = 45;       // how steep the blade sits, degrees
cheek = 11;       // how thick the wood beside the blade is
width = iron + 2 + 2*cheek; mouth = -length*0.12; t = 4;
piece("body", "hardwood", "#9c6536") rotate([0, 0, 0]) difference() {
  hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(width/2 - 4), y*(length/2 - 8), 0]) { cylinder(r = 4, h = height - 4); translate([0, 0, height - 4]) sphere(r = 4); }
  translate([0, mouth, 0]) rotate([90, 0, 90]) linear_extrude(iron + 2, center = true) polygon([[-3, -1], [2, -1], [2 + (height + 2)/tan(pitch) + 14, height + 1], [-3 - height*0.35, height + 1]]);
}
translate([0, mouth + 2, 0]) rotate([pitch - 90, 0, 0]) {
  piece("blade", "steel", "#b9bec5") translate([-iron/2, -t, 1]) difference() { cube([iron, t, height*2.05]); translate([-1, -t, -1]) rotate([25, 0, 0]) translate([0, -8, 0]) cube([iron + 2, 8, 16]); }
}
piece("cross pin", "brass", "#c9a227") translate([0, mouth + 2 + (height*0.62)/tan(pitch) - 17, height*0.62 + 6]) rotate([0, 90, 0]) cylinder(d = 9, h = width - 4, center = true);
piece("wedge", "hardwood", "#c08a50") translate([0, mouth + 2, 0]) rotate([pitch - 90, 0, 0]) translate([-iron/2 + 1, -t, height*0.55]) rotate([90, 0, 90]) linear_extrude(iron - 2) polygon([[0, 0], [0, height*1.35], [-15, height*1.35], [-2, 0]]);
piece("front knob", "hardwood", "#5b3a21") translate([0, -length/2 + 34, height - 1]) rotate_extrude() polygon([[0, 0], [13, 0], [9, 8], [9, 14], [16, 24], [15, 33], [8, 38], [0, 39]]);
