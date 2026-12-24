// Model train
// also: toy train, model locomotive
// A little engine with a coal wagon. A motor in the cab turns the wheels, and a phone starts and stops it.
place("desk");
gauge = 64;       // how far apart the rails are
round = 62;       // how fat its body is
length = 210;     // how long the engine is
wheel = 46;       // how big the wheels are
funnel = 46;      // how high the chimney is
track = 460;      // how long the track is
wagon = 130;      // how long the wagon is
bed = 8; zr = 2*bed; r = wheel/2; zf = zr + wheel*0.62; zb = zf + 14 + round/2; front = -track*0.38; back = front + length; cabl = 62; wg = back + 16; hw = gauge/2; w = gauge + 22; plastic = "printed plastic"; red = "#d5382c"; green = "#1f6b45"; black = "#26282c"; gold = "#d9a53a";
for (i = [0 : 9]) piece("sleeper", "wood", "#8a6238") translate([0, (i - 4.5)*track/10, bed/2]) cube([gauge + 44, 18, bed], center = true);
for (s = [-1, 1]) piece("rail", "aluminium", "#b9bdc2") translate([s*hw, 0, bed]) rotate([90, 0, 0]) linear_extrude(track, center = true) polygon([[-4, 0], [4, 0], [1.5, 3], [1.5, bed], [-1.5, bed], [-1.5, 3]]);
module wheels(y, d) turns([0, y, zr + d/2], [1, 0, 0]) translate([0, y, zr + d/2]) rotate([0, 90, 0]) { piece("axle", "steel", "#c9ccd0") cylinder(d = 6, h = gauge + 10, center = true); for (s = [-1, 1]) piece("wheel", plastic, red) translate([0, 0, s*hw]) difference() { union() { cylinder(d = d, h = 7, center = true); translate([0, 0, -s*4.5]) cylinder(d = d + 5, h = 2, center = true); } for (a = [0 : 60 : 300]) rotate(a) translate([d*0.27, 0, 0]) cylinder(d = d*0.2, h = 20, center = true); } }
for (k = [0.38, 0.62, 0.86]) wheels(front + length*k, wheel);
for (y = [front + length*0.12, wg + wagon*0.24, wg + wagon*0.76]) wheels(y, wheel*0.64);
piece("frame", plastic, black) translate([0, front + length/2 - 2, zf]) difference() { union() { translate([0, 0, 7]) cube([w, length + 8, 14], center = true); translate([0, 6, -7]) cube([gauge - 22, length*0.92, 14.1], center = true); } for (k = [0.38, 0.62, 0.86], s = [-1, 1]) translate([s*hw, length*(k - 0.5) + 2, zr + r - zf]) rotate([0, 90, 0]) cylinder(d = wheel + 11, h = 15, center = true); }
translate([0, front, zb]) rotate([-90, 0, 0]) {
  piece("engine body", plastic, green) cylinder(d = round, h = length - cabl);
  for (k = [0.18, 0.62]) piece("body band", "brass", gold) translate([0, 0, (length - cabl)*k]) linear_extrude(5) difference() { circle(d = round + 3); circle(d = round); }
  piece("front door", plastic, black) translate([0, 0, -9]) cylinder(d1 = round*0.5, d2 = round - 4, h = 9);
  piece("lamp", "bought", "#ffe28a") translate([0, 0, -16]) cylinder(d = 18, h = 7);
}
piece("funnel", plastic, gold) translate([0, front + 26, zb + round/2 - 5]) rotate_extrude() polygon([[0, 0], [12, 0], [10, 10], [10, funnel - 8], [17, funnel], [17, funnel + 7], [12, funnel + 7], [0, funnel - 2]]);
piece("dome", plastic, gold) translate([0, front + (length - cabl)*0.6, zb + round/2 - 6]) scale([1, 1, 1.9]) sphere(d = 26);
translate([0, back - cabl/2, zf + 14]) { h = round + 34;
  piece("cab", plastic, green) translate([0, 0, h/2]) difference() { cube([w, cabl, h], center = true); translate([0, 4, 0]) cube([w - 6, cabl, h + 1], center = true); translate([0, 6, h*0.2]) cube([w*2, cabl*0.5, h*0.34], center = true); }
  piece("cab roof", plastic, black) translate([0, 0, h]) rotate([90, 0, 0]) linear_extrude(cabl + 14, center = true) difference() { scale([1, 0.32]) circle(d = w + 14); translate([0, -99]) square(198, center = true); }
  piece("gear motor", "bought", "#ffd23f") translate([0, 4, 12]) cube([22, 50, 22], center = true); }
for (s = [-1, 1]) { piece("cylinder", plastic, red) translate([s*(hw + 17), front + 4, zr + r]) { rotate([-90, 0, 0]) cylinder(d = 24, h = 40); translate([-s*8, 20, 14]) cube([16, 34, 14], center = true); } piece("coupling rod", "aluminium", "#c9ccd0") translate([s*(hw + 10), front + length*0.52, zr + r - 6]) cube([5, length*0.78, 8], center = true); }
piece("bumper beam", plastic, red) translate([0, front - 9, zf + 4]) { cube([gauge + 30, 8, 20], center = true); for (s = [-1, 1]) translate([s*hw, 0, 0]) rotate([90, 0, 0]) cylinder(d1 = 6, d2 = 18, h = 15); }
translate([0, wg + wagon/2, zf]) {
  piece("wagon", plastic, green) { for (k = [-0.26, 0.26]) translate([0, wagon*k, -7]) cube([gauge - 22, 24, 16], center = true); translate([0, 0, 32]) difference() { cube([w, wagon, 64], center = true); translate([0, 0, 3]) cube([w - 6, wagon - 6, 64], center = true); } }
  piece("load of stones", "stone", "#1c1d20") for (i = [0 : 11]) translate([(i % 3 - 1)*gauge*0.32, (i - 5.5)*wagon*0.068, 55 + i*7 % 9]) sphere(d = 32, $fn = 6);
  piece("battery box", "bought", black) translate([0, 0, 11]) cube([62, 58, 16], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, 26]) cube([54, 70, 14], center = true); }
piece("coupling", "steel", "#c9ccd0") translate([0, back + 9, zf + 6]) cube([14, 20, 5], center = true);
