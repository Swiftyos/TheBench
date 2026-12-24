// Spider robot
// also: robot spider, eight legged robot, mechanical spider, creepy crawly robot
// Eight thin legs with high knees, and a servo at each hip and knee. It creeps along, stops, and rears up when its eyes see something move.
place("floor");
belly = 130;      // how wide the round back part is
head = 92;        // how wide the front part is
reach = 200;      // how far the legs reach out
knee = 130;       // how high the knees are
stand = 58;       // how high the body stands
leg = 11;         // how thick the legs are
fan = 34;         // how far apart the legs spread, degrees
dark = "#2a2230"; purple = "#7a3fc0"; green = "#b8f04a"; steel = "#c9ccd0"; zc = stand + head*0.2; hx = max(38.6, head*0.42); kx = hx + reach*0.36; yc = head*0.56 + belly*0.6 + 6; pads = [[0.13, 0.36, 15], [-0.13, 0.36, 15], [0.3, 0.3, 10], [-0.3, 0.3, 10], [0.1, 0.62, 9], [-0.1, 0.62, 9], [0.27, 0.55, 8], [-0.27, 0.55, 8]];
module front(o) translate([0, 0, zc]) scale([1, 1.12, 0.62]) sphere(d = head - 2*o);
module back_(o) translate([0, yc, zc + belly*0.17]) rotate([14, 0, 0]) scale([1, 1.2, 0.88]) sphere(d = belly - 2*o);
piece("front body", "printed plastic", dark) difference() { front(0); front(3); translate([0, head*0.7, zc]) cube([34, 60, 20], center = true); }
piece("back body", "printed plastic", purple) difference() { back_(0); back_(3); }
piece("waist", "printed plastic", dark) hull() { translate([0, head*0.44, zc]) sphere(d = 34); translate([0, yc - belly*0.52, zc + belly*0.08]) sphere(d = 30); }
piece("battery shelf", "printed plastic", dark) intersection() { back_(3); translate([0, yc, zc - 14]) cube([400, 400, 3], center = true); }
piece("back mark", "printed plastic", green) intersection() { difference() { back_(-1.4); back_(0); } translate([0, yc + belly*0.08, zc + belly]) linear_extrude(belly*2, center = true) { for (y = [-0.24, 0, 0.24]) translate([0, y*belly]) rotate(45) square(belly*(0.2 - abs(y)*0.22), center = true); } translate([0, 0, zc + belly*0.6 + 200]) cube([400, 900, 400 + belly*0.4], center = true); }
for (p = pads) { a = p[0]*head*0.96; z = p[1]*head*0.31; y = 0.56*head*sqrt(max(0.02, 1 - pow(a/(head*0.5), 2) - pow(z/(head*0.31), 2))); piece("eye", "bought", p[2] > 12 ? green : "#17181a") translate([a, -y, zc + z]) sphere(d = p[2]); }
for (s = [-1, 1]) piece("fang", "printed plastic", purple) hull() { translate([s*9, -head*0.5, zc - 9]) sphere(d = 13); translate([s*7, -head*0.56, zc - 28]) sphere(d = 4); }
piece("body plate", "printed plastic", dark) translate([0, 0, stand - 3]) linear_extrude(3) hull() { circle(d = head*0.9); translate([0, head*0.4]) circle(d = 40); }
module bone(a, b2, d1, d2) hull() { translate(a) sphere(d = d1); translate(b2) sphere(d = d2); }
for (s = [-1, 1], i = [0 : 3]) rotate([0, 0, s > 0 ? (i - 1.8)*fan : 180 - (i - 1.8)*fan]) {
  piece("servo", "bought", "#2f7fc4") translate([hx, 0, stand + 8]) cube([23, 12, 16], center = true);
  opens([hx + 16, 0, stand + 8], [0, 0, 1], by = 18) { piece("hip", "printed plastic", purple) translate([hx + 21, 0, stand + 8]) { cube([19, 16, 20], center = true); translate([9, 0, 0]) rotate([90, 0, 0]) cylinder(d = 20, h = 16, center = true); }
    opens([hx + 30, 0, stand + 8], [0, 1, 0], by = 14) { piece("upper leg", "printed plastic", dark) for (k = [-1, 1]) translate([0, k*(8.3 + leg*0.25), 0]) rotate([90, 0, 0]) linear_extrude(leg*0.5, center = true) hull() { translate([hx + 30, stand + 8]) circle(d = 18); translate([kx, knee]) circle(d = 16); }
      piece("hip pin", "steel", steel) translate([hx + 30, 0, stand + 8]) rotate([90, 0, 0]) cylinder(d = 5, h = 17 + leg, center = true);
      piece("servo", "bought", "#2f7fc4") translate([kx - 6, 0, knee - 3]) cube([22, 16, 12], center = true);
      opens([kx, 0, knee], [0, 1, 0], by = -14) { piece("knee pin", "steel", steel) translate([kx, 0, knee]) rotate([90, 0, 0]) cylinder(d = 5, h = 22 + leg*1.8, center = true);
        piece("lower leg", "printed plastic", purple) { for (k = [-1, 1]) translate([0, k*(8.8 + leg*0.75), 0]) rotate([90, 0, 0]) linear_extrude(leg*0.45, center = true) hull() { translate([kx, knee]) circle(d = 17); translate([kx + 17, knee - 12]) circle(d = 10); } translate([kx + 17, 0, knee - 13]) rotate([90, 0, 0]) cylinder(d = 11, h = 17.6 + leg*1.9, center = true); bone([kx + 17, 0, knee - 13], [hx + reach*0.78, 0, knee*0.42], leg + 3, leg); bone([hx + reach*0.78, 0, knee*0.42], [hx + reach, 0, 5], leg, 7); }
        piece("foot", "rubber", "#17181a") translate([hx + reach, 0, 3.4]) sphere(d = 7.4); }
    } } }
piece("battery pack", "bought", "#ffb21f") translate([0, yc, zc + 2.5]) cube([belly*0.4, belly*0.5, 30], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 2, stand + 4]) cube([51, 21, 8], center = true);
piece("motion sensor", "bought", "#f7f5ef") translate([0, -head*0.43, zc - 12]) cube([24, 16, 14], center = true);
