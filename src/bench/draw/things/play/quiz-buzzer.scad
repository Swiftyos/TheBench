// Quiz buzzer
// also: game show buzzer, buzz-in button, lockout buzzer, trivia buzzer, first-press game
// Each player has a big button. The box lights up the number of whoever pressed first, beeps, and ignores the others.
place("desk");
players = 4;      // how many players there are
puck = 88;        // how big the buttons are
gap = 26;         // how far apart the buttons are
box_height = 74;  // how high the box is
wall = 2.4;       // how thick the walls are
lead = 90;        // how far the buttons are from the box
c = ["#e4372e", "#3f8fe8", "#ffd23d", "#5ec46a", "#ff8a3d", "#8a6bff"]; p = puck + gap; w = max(players*34 + 90, 200); d = 96; h = max(box_height, 60); yb = lead/2 + d/2; yp = -lead/2 - puck/2; fy = yb - d/2;
module slab(w, d, h, r) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - r), y*(d/2 - r)]) circle(r = r);
piece("box", "printed plastic", "#2b3a55") translate([0, yb, 0]) difference() { slab(w, d, h, 12); translate([0, 0, wall]) slab(w - 2*wall, d - 2*wall, h, 12 - wall); for (i = [-3 : 3]) translate([-w/2, i*8, h*0.5]) cube([4*wall, 3, h*0.4], center = true); }
piece("lid", "printed plastic", "#f5f2ea") translate([0, yb, h]) slab(w, d, 3, 12);
for (i = [0 : players - 1]) piece("light", "bought", i == 1 ? "#8fd0ff" : c[i % 6]) translate([(i - (players - 1)/2)*34 - 32, fy, h*0.5]) rotate([90, 0, 0]) { translate([0, 0, -10]) cylinder(d = 20, h = 10); cylinder(d = 28, h = 4); translate([0, 0, 4]) scale([1, 1, 0.5]) sphere(d = 24); }
piece("digit display", "bought", "#ff5a36") translate([w/2 - 36, fy, h*0.5 - 19]) rotate([90, 0, 0]) translate([0, 0, 2]) linear_extrude(4) text("2", size = 38, halign = "center");
piece("display board", "bought", "#17181b") translate([w/2 - 36, fy - 1, h*0.5]) cube([44, 2, 54], center = true);
piece("speaker", "bought", "#26282c") translate([-w/2 + wall, yb, h*0.5]) rotate([0, 90, 0]) cylinder(d = 40, h = 20);
piece("microcontroller board", "bought", "#1f6f4a") translate([w*0.12, yb + 4, wall + 7]) cube([70, 54, 14], center = true);
piece("battery box", "bought", "#26282c") translate([-w*0.14, yb + 4, h - 8]) cube([62, 58, 16], center = true);
piece("reset button", "bought", "#ff7a3d") translate([w*0.32, yb, h + 3]) { translate([0, 0, -12]) cylinder(d = 14, h = 15); cylinder(d = 24, h = 3); translate([0, 0, 3]) cylinder(d = 18, h = 3); }
piece("power switch", "bought", "#e4372e") translate([-w*0.3, yb + d/2, h*0.4]) { cube([20, 22, 13], center = true); translate([0, 12, 0]) cube([17, 3, 10], center = true); }
for (i = [0 : players - 1]) { x = (i - (players - 1)/2)*p; bx = (i - (players - 1)/2)*34 - 10; y = yp - abs(i - (players - 1)/2)*-22;
  piece("button base", "printed plastic", "#26282c") translate([x, y, 0]) difference() { cylinder(d1 = puck, d2 = puck - 8, h = 28, $fn = 40); translate([0, 0, -1]) cylinder(d = puck - 14, h = 27, $fn = 40); }
  piece("arcade button", "bought", c[i % 6]) translate([x, y, 28]) { cylinder(d = puck - 18, h = 8, $fn = 40); translate([0, 0, 8]) scale([1, 1, 0.5]) sphere(d = puck - 20, $fn = 40); translate([0, 0, -20]) cylinder(d = 26, h = 21); }
  piece("cable", "bought", "#4a4f57") { l = [[x, y + puck/2 - 8, 8], [x, y + puck/2 + 14, 3], [(x + bx)/2, (y + puck/2 + fy)/2, 3], [bx, fy - 16, 3], [bx, fy + 1, 9]]; for (k = [0 : 3]) hull() { translate(l[k]) sphere(d = 5); translate(l[k + 1]) sphere(d = 5); } } }
