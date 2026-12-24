// Night light
// also: moon night light, nursery lamp, bedside glow light, child's night lamp
// A sleepy crescent moon that glows softly by the bed. A light sensor in its base switches it on when the room gets dark.
place("desk");
moon = 140;       // how big the moon is across
deep = 34;        // how deep the moon is
base_width = 150; // how wide the base is
base_height = 34; // how high the base is
star = 44;        // how big the star is
wall = 2.4;       // how thick the plastic is
base_depth = 78; up = base_height + moon*0.47;
module crescent(o = 0) difference() { circle(d = moon - 2*o); translate([moon*0.24, moon*0.1]) circle(d = moon*0.76 + 2*o); }
module slab(w, d, r) offset(r) square([w - 2*r, d - 2*r], center = true);
module face(y) translate([0, y, up]) rotate([90, 0, 0]) children();
piece("base", "printed plastic", "#3d4f8f") difference() { linear_extrude(base_height) slab(base_width, base_depth, 16); translate([0, 0, -wall]) linear_extrude(base_height) slab(base_width - 2*wall, base_depth - 2*wall, 14); translate([base_width*0.3, -base_depth/2, base_height*0.5]) rotate([90, 0, 0]) cylinder(d = 6, h = 20, center = true); }
piece("bottom", "printed plastic", "#2c3a6b") linear_extrude(3) slab(base_width - 2*wall - 0.6, base_depth - 2*wall - 0.6, 13);
piece("moon", "printed plastic", "#ffe28a") difference() { face(deep/2) linear_extrude(deep) crescent(); face(deep/2 + 1) linear_extrude(deep + 1 - wall) crescent(wall); translate([-60, -40, 0]) cube([120, 80, base_height]); }
piece("moon back", "printed plastic", "#ffd45e") difference() { face(deep/2 + 2) linear_extrude(2) crescent(); translate([-60, -40, 0]) cube([120, 80, base_height]); }
piece("LED strip", "bought", "#fff3c4") face(deep/2) translate([-moon*0.36, -moon*0.2, 0]) cube([10, moon*0.4, 3]);
piece("closed eye", "printed plastic", "#3d4f8f") face(-deep/2) translate([-moon*0.335, moon*0.03, 0]) linear_extrude(1.5) difference() { circle(d = 24); circle(d = 18); translate([-20, -3]) square([40, 30]); }
piece("smile", "printed plastic", "#e4572e") face(-deep/2) translate([-moon*0.27, -moon*0.14, 0]) rotate(20) linear_extrude(1.5) difference() { circle(d = 28); circle(d = 22); translate([-20, -7]) square([40, 30]); }
piece("star post", "steel", "#b9bcc0") translate([moon*0.27, 0, base_height - wall]) cylinder(d = 4, h = moon*0.5);
piece("star", "printed plastic", "#ffb52e") translate([moon*0.27, 6, base_height - wall + moon*0.5 + star*0.22 + 1]) rotate([90, 0, 0]) linear_extrude(12) polygon([for (i = [0 : 9]) let (r = i % 2 == 0 ? star/2 : star*0.22) [r*sin(i*36), r*cos(i*36)]]);
piece("light sensor", "bought", "#2b2e33") translate([base_width*0.3, -base_depth/2 + 8, base_height*0.5]) rotate([90, 0, 0]) cylinder(d = 6, h = 10);
piece("battery box", "bought", "#26282c") translate([-base_width*0.2, 0, 11]) cube([62, 58, 16], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([base_width*0.22, 0, 7]) cube([21, 51, 8], center = true);
piece("switch", "bought", "#f2efe6") translate([base_width*0.1, base_depth/2 - 3, base_height*0.55]) cube([14, 10, 9], center = true);
