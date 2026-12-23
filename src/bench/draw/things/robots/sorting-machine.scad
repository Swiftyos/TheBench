// Sorting machine
// also: colour sorter, candy sorter, bead sorter, marble sorter, colour sorting machine
// Sweets drop from the funnel one at a time. A sensor sees the colour, and the chute swings round to the right cup before it lets go.
place("desk");
width = 360;      // how wide the base is
depth = 340;      // how deep the base is
tower = 260;      // how high the tower is
funnel = 170;     // how wide the funnel is
cup = 62;         // how wide the cups are
cups = 5;         // how many cups there are
sweet = 18;       // how big the sweets are
b = 12; tw = 110; td = 90; yt = depth*0.2; yf = yt - td/2; pz = b + tower*0.56; R = depth*0.44; col = ["#e8262a", "#ffc93c", "#35b45a", "#2f7fe0", "#ff8a1f", "#9a4ad0", "#f7f5ef"]; white = "#f4f5f6"; dark = "#26282c"; pine = "#e2c08d"; teal = "#12a59a"; step = min(38, 170/cups); drop = 34; la = atan2(pz - b - cup - 8, R - cup*0.2);
module arc(i) translate([0, yf - drop, 0]) rotate((i - (cups - 1)/2)*step) translate([0, -R, 0]) children();
piece("base", "plywood", pine) linear_extrude(b) hull() { translate([0, yt]) square([tw + 70, td + 40], center = true); for (i = [0 : cups - 1]) arc(i) circle(d = cup + 24); }
piece("tower", "printed plastic", white) translate([0, yt, b]) difference() { translate([-tw/2, -td/2, 0]) cube([tw, td, tower]); translate([-tw/2 + 3, -td/2 + 3, -1]) cube([tw - 6, td - 2, tower - 2]); translate([0, 0, tower - 9]) cylinder(d = 46, h = 20); translate([0, -td/2, tower*0.72]) cube([60, 20, 34], center = true); }
piece("back door", "printed plastic", teal) translate([-tw/2, yt + td/2 + 1, b]) cube([tw, 3, tower]);
piece("window", "clear plastic", "#cfeef5") translate([0, yf - 1.5, b + tower*0.72]) cube([72, 3, 44], center = true);
piece("funnel", "printed plastic", teal) translate([0, yt, b + tower]) difference() { union() { cylinder(d = 78, h = 4); cylinder(d1 = 46, d2 = funnel, h = 80); translate([0, 0, 78]) cylinder(d = funnel + 8, h = 5); } translate([0, 0, -0.1]) cylinder(d1 = 40, d2 = funnel - 6, h = 80.2); translate([0, 0, 79]) cylinder(d = funnel - 6, h = 9); }
rh = funnel*0.3; piece("sweets", "bought", col[0]) for (i = [0 : 2 : 8]) translate([rh*cos(i*40), yt + rh*sin(i*40), b + tower + 60]) sphere(d = sweet*1.5);
piece("sweets", "bought", col[1]) for (i = [1 : 2 : 7]) translate([rh*cos(i*40), yt + rh*sin(i*40), b + tower + 60]) sphere(d = sweet*1.5);
turns([0, 0, 0], [0, 0, 1]) piece("pocket wheel", "printed plastic", "#ff8a1f") translate([0, yt, b + tower*0.72 - 26]) difference() { cylinder(d = 78, h = 14); for (a = [0 : 60 : 300]) rotate(a) translate([28, 0, -1]) cylinder(d = sweet + 3, h = 30); }
turns([0, yf - drop, 0], [0, 0, 1]) translate([0, yf - drop, pz]) { piece("chute", "printed plastic", "#ff8a1f") rotate([la, 0, 0]) translate([0, 14, 0]) rotate([90, 0, 0]) linear_extrude(R/cos(la) - 14) difference() { circle(d = 40); circle(d = 34); translate([-40, 6]) square(80); }
  piece("chute shaft", "steel", "#c9ccd0") translate([0, 0, -46]) cylinder(d = 8, h = 27); }
piece("servo", "bought", "#2f7fc4") translate([0, yf - drop + 6, pz - 66]) cube([20, 40, 40], center = true);
piece("servo shelf", "printed plastic", white) translate([-24, yf - drop - 14, pz - 92]) cube([48, drop + 14, 6]);
for (i = [0 : cups - 1]) { piece("cup", "bought", col[i % 7]) translate([0, 0, b]) arc(i) difference() { cylinder(d1 = cup - 12, d2 = cup, h = cup); translate([0, 0, 3]) cylinder(d1 = cup - 17, d2 = cup - 4, h = cup); }
  piece("sweets", "bought", col[i % 7]) translate([0, 0, b + 3 + sweet/2]) arc(i) for (a = [0 : 120 : 240]) rotate(a) translate([sweet*0.6, 0, 0]) sphere(d = sweet); }
piece("light sensor", "bought", "#1f7a55") translate([0, yf + 13, b + tower*0.72 + 24]) cube([30, 20, 8], center = true);
piece("motor", "bought", dark) translate([0, yt, b + tower*0.72 - 56]) { cylinder(d = 36, h = 30); translate([0, 0, 28]) cylinder(d = 6, h = 14); }
piece("motor shelf", "printed plastic", white) translate([0, yt, b + tower*0.72 - 59]) cube([tw - 6, td - 6, 6], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, yt, b + 7]) cube([54, 70, 14], center = true);
piece("switch", "bought", "#e8262a") translate([tw/2 + 4, yt, b + 60]) cube([8, 14, 20], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([tw/2, yt, b + 20]) cube([8, 9, 4], center = true);
