// Light-up hat
// also: LED hat, party hat with lights, glowing hat, disco hat, light-up top hat
// A tall party hat with rings of light. The battery and the board hide in the top of the crown, above your head.
place("body");
round = 580;      // how far it is round the head
height = 165;     // how high the crown is
brim = 56;        // how wide the brim is
lights = 20;      // how many coloured lights there are
felt = 3;         // how thick the felt is
r = round/2/PI + felt; H = max(height, 130); lit = ["#ff5a4a", "#ffb03d", "#ffe04a", "#6be07a", "#4fd8e8", "#5a8cff", "#b06bff", "#ff7ad0"];
module ring(r1, r2, z, h) translate([0, 0, z]) linear_extrude(h) difference() { circle(r = r2, $fn = 60); circle(r = r1, $fn = 60); }
piece("brim", "felt", "#26282c") ring(r - felt, r + brim, 0, felt);
piece("crown", "felt", "#26282c") ring(r - felt, r, felt, H - felt);
piece("top", "felt", "#26282c") translate([0, 0, H]) cylinder(r = r, h = felt, $fn = 60);
piece("LED strip", "bought", "#46d7ff") ring(r + brim, r + brim + 3, -2, 8);
piece("LED strip", "bought", "#ff5ac8") ring(r, r + 3, H - 10, 10);
piece("ribbon", "ribbon", "#7a3fb8") ring(r, r + 2, felt, 46);
for (i = [0 : lights - 1]) piece("LED", "bought", lit[i%8]) rotate(i*360/lights + 9) translate([r + 2, 0, felt + 23]) rotate([0, 90, 0]) { cylinder(d = 13, h = 2); translate([0, 0, 2]) scale([1, 1, 0.6]) sphere(d = 11); }
piece("inner shelf", "foam", "#f5f2ea") translate([0, 0, H - 40]) cylinder(r = r - felt, h = 5, $fn = 60);
piece("battery pack", "bought", "#3d6fb5") translate([30, 0, H - 35 + 10]) cube([56, 70, 20], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-36, 0, H - 35 + 4]) cube([21, 51, 8], center = true);
piece("button", "bought", "#ffc53d") translate([0, -r, H*0.62]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 12, h = 11); cylinder(d = 17, h = 2); }
