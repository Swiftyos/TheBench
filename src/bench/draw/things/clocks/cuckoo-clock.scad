// Cuckoo clock
// also: black forest clock, bird clock, chalet clock
// A little wooden house with carved leaves. On the hour the door flies open and a bird calls. Two pine cone weights drive it and a pendulum keeps it in time.
place("wall");
width = 210;      // how wide the house is
height = 250;     // how high the house is
depth = 120;      // how deep the house is
dial = 105;       // how wide the dial is
chain = 200;      // how long the chains are
leaf = 78;        // how big the carved leaves are
board = 9;        // how thick the wood is
z0 = chain + 110; w = width/2; t = board; eave = z0 + height*0.56; peak = z0 + height; s = (peak - eave)/w; X = w + 38; v = 12*sqrt(1 + s*s); f = -depth; mid = z0 + height*0.36; door = z0 + height*0.72; brown = "#7a4320"; pale = "#f3e2bd";
module facing(y, x = 0, z = 0) translate([x, y, z]) rotate([90, 0, 0]) children();
module house() polygon([[-w, z0], [w, z0], [w, eave], [0, peak], [-w, eave]]);
module leafy(at, turn, k, tint = "#5f7f34") piece("carved leaf", "hardwood", tint) facing(f, at[0], at[1]) rotate(turn) linear_extrude(8) scale(k*leaf/100) polygon([[-4, 0], [4, 0], [8, 16], [34, 6], [30, 26], [52, 40], [28, 46], [34, 70], [14, 62], [0, 100], [-14, 62], [-34, 70], [-28, 46], [-52, 40], [-30, 26], [-34, 6], [-8, 16]]);
module hand(name, a, y, long) turns([0, 0, mid], [0, 1, 0]) piece(name, "printed plastic", pale) translate([0, y, mid]) rotate([0, a, 0]) rotate([90, 0, 0]) linear_extrude(2) { translate([-1.5, -6]) square([3, long]); translate([0, long*0.62]) circle(d = 8); circle(d = 10); }
piece("back", "plywood", brown) facing(0) linear_extrude(t) house();
piece("front", "hardwood", brown) facing(f + t) linear_extrude(t) difference() { house(); translate([0, door]) { translate([-19, -20]) square([38, 28]); translate([0, 8]) circle(d = 38); } }
for (m = [-1, 1]) piece("side", "hardwood", brown) translate([m*(w - t/2), -depth/2, (z0 + eave)/2]) cube([t, depth - 2*t, eave - z0], center = true);
piece("floor", "plywood", brown) translate([-w + t, f + t, z0]) cube([width - 2*t, depth - 2*t, t]);
for (m = [0, 1]) mirror([m, 0, 0]) piece("roof board", "hardwood", "#4a2814") facing(0) linear_extrude(depth + 34) polygon([[0, peak], [X, peak - X*s], [X, peak - X*s + v], [0, peak + v]]);
piece("dial", "plywood", "#3a2012") facing(f, 0, mid) cylinder(d = dial, h = 6);
piece("numbers", "card", pale) facing(f - 6, 0, mid) linear_extrude(1) { r = dial*0.32; difference() { circle(r = r + 1.6); circle(r = r); } for (i = [0 : 11]) rotate(-i*30) translate([0, r]) text(["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"][i], size = dial*0.14, halign = "center"); }
piece("clock movement", "bought", "#d9a62e") { translate([-45, f + t, z0 + t]) cube([90, 60, mid - z0 + 8]); facing(f + t + 1, 0, mid) cylinder(d = 6, h = t + 14); }
hand("hour hand", 300, f - 8, dial*0.28); hand("minute hand", 0, f - 11, dial*0.42);
opens([-19, f, 0], [0, 0, 1], by = 35) piece("little door", "plywood", "#c4222b") translate([-19, f, door]) rotate([0, 0, -110]) facing(0, 19) linear_extrude(3) { translate([-18.5, -19]) square([37, 27]); translate([0, 8]) circle(d = 37); }
slides([0, 1, 0], by = 44) translate([0, f, door - 4]) { piece("bird perch", "hardwood", brown) translate([-6, -34, -15]) cube([12, 74, 5]); piece("cuckoo", "hardwood", "#2f7fd0") { translate([0, -16, 0]) scale([0.75, 1.25, 0.85]) sphere(d = 25); translate([0, -31, 12]) sphere(d = 17); translate([0, -38, 12]) rotate([90, 0, 0]) cylinder(d1 = 7, d2 = 1, h = 14); } }
for (m = [-1, 1]) { leafy([m*w*0.92, z0 - 8], m*32, 1.05); leafy([m*w*0.94, z0 + height*0.36], -m*10, 0.9); }
leafy([0, z0 + 14], 180, 0.95, "#7f9a3c");
translate([0, -28, peak + v - 6]) { piece("carved bird", "hardwood", "#8a5a34") translate([0, 0, 16]) { scale([1.5, 0.8, 0.9]) sphere(d = 28); translate([-20, 0, 15]) sphere(d = 18); translate([-28, 0, 15]) rotate([0, -90, 0]) cylinder(d1 = 7, d2 = 1, h = 13); hull() { translate([14, 0, 4]) sphere(d = 12); translate([44, 0, 14]) sphere(d = 7); } } }
for (m = [-1, 1]) translate([m*34, f + 40, 0]) { drop = m > 0 ? chain*0.72 : chain; piece("chain", "bought", "#b9a06a") translate([0, 0, z0 - drop]) cylinder(d = 3, h = drop); piece("pine cone weight", "bought", "#6b4a2a") translate([0, 0, z0 - drop - 90]) rotate_extrude() polygon([[0, 0], [8, 4], [14, 14], [10, 15], [19, 32], [14, 33], [21, 52], [15, 53], [18, 70], [11, 71], [6, 88], [0, 90]]); }
turns([0, f + 74, z0], [0, 1, 0], by = 10) piece("pendulum", "hardwood", pale) { translate([0, f + 74, z0 - chain*0.62]) cylinder(d = 5, h = chain*0.62); facing(f + 78, 0, z0 - chain*0.62) cylinder(d = 44, h = 8); }
