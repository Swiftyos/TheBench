// Model submarine
// also: RC submarine, remote control submarine, toy submarine, submarine model
// A pump lets water into the tank and it dives; blow it out and it comes up. The tail fins steer it up, down and sideways.
place("water");
length = 640;     // how long it is
wide = 112;       // how wide the hull is
tower = 84;       // how high the tower is
prop = 78;        // how wide the propeller is
blades = 5;       // how many blades the propeller has
fin = 62;         // how far the tail fins stick out
portholes = 4;    // how many round windows it has on each side
R = wide/2; hot = "#ff6a2a"; white = "#f7f5ef"; dark = "#22303c"; steel = "#c9ccd0"; blue = "#8fdcff"; gold = "#e2b13c"; nose = length*0.2; tail = length*0.32; mid = length - nose - tail - 30; ym = -length/2 + nose; yt = ym + mid; ye = yt + tail; yd = ym + mid*0.42; yf = yt + tail*0.72; rf = R*(1 - pow(0.72, 1.7)*0.8);
function rt(k) = R*(1 - pow(k, 1.7)*0.8);
module along(y) translate([0, y, 0]) rotate([-90, 0, 0]) children();
translate([0, 0, R + 30]) {
  piece("nose", "printed plastic", white) along(ym) rotate_extrude() polygon(concat([for (i = [0 : 12]) [R*sin(i*7.5), -nose*cos(i*7.5)]], [for (i = [12 : -1 : 0]) [(R - 3)*sin(i*7.5), -(nose - 4)*cos(i*7.5)]]));
  piece("hull", "printed plastic", hot) along(ym) linear_extrude(mid) difference() { circle(r = R); circle(r = R - 3); }
  piece("tail cone", "printed plastic", hot) along(yt) rotate_extrude() polygon(concat([for (i = [0 : 12]) [rt(i/12), i*tail/12]], [for (i = [12 : -1 : 0]) [rt(i/12) - 3, i*tail/12]]));
  piece("joint ring", "bought", dark) for (y = [ym, yt]) along(y - 5) linear_extrude(10) difference() { circle(r = R + 2.5); circle(r = R); }
  piece("tower", "printed plastic", white) translate([0, yd, R*0.8]) difference() { hull() for (z = [0, 1]) translate([0, z*6, z*tower]) linear_extrude(1) for (y = [-1, 1]) translate([0, y*(mid*0.2 - z*5)]) circle(d = wide*0.44 - z*6); translate([0, 0, -1]) linear_extrude(tower - 3) for (k = [0]) hull() for (y = [-1, 1]) translate([0, y*mid*0.16]) circle(d = wide*0.44 - 10); }
  piece("tower window", "printed plastic", dark) translate([0, yd + 5, R*0.8 + tower*0.72]) linear_extrude(tower*0.14) difference() { hull() for (y = [-1, 1]) translate([0, y*(mid*0.2 - 3)]) circle(d = wide*0.44 - 2); translate([-wide, -mid*0.08]) square([wide*2, mid]); }
  for (s = [-1, 1]) piece("tower fin", "printed plastic", hot) translate([s*wide*0.19, yd + 4, R*0.8 + tower*0.48]) linear_extrude(5) scale([s, 1]) polygon([[0, -24], [fin*0.9, -10], [fin*0.9, 14], [0, 24]]);
  piece("periscope", "bought", steel) translate([0, yd - 14, R*0.8 + tower - 2]) { cylinder(d = 9, h = 74); translate([0, -4, 72]) rotate([90, 0, 0]) cylinder(d = 14, h = 20, center = true); }
  piece("antenna", "bought", dark) translate([0, yd + 26, R*0.8 + tower - 2]) cylinder(d = 4, h = 96);
  for (s = [-1, 1], i = [0 : portholes - 1]) translate([s*R, ym + (i + 0.5)*mid/portholes, 4]) rotate([0, s*90, 0]) { piece("porthole ring", "bought", gold) translate([0, 0, -5]) difference() { cylinder(d = 30, h = 8); translate([0, 0, -1]) cylinder(d = 22, h = 20); } piece("porthole", "clear plastic", blue) translate([0, 0, -4]) cylinder(d = 22, h = 5); }
  for (a = [0, 90, 180, 270]) { piece("tail fin", "printed plastic", white) rotate([0, a, 0]) rotate([90, 0, 90]) linear_extrude(4, center = true) polygon([[yt + tail*0.3, rt(0.3) - 3], [yf - 10, rf + fin*0.7], [yf - 4, rf + fin*0.7], [yf - 4, rf - 4]]);
    rotate([0, a, 0]) opens([0, yf, 0], [0, 0, 1], by = 20) { piece("rudder", "printed plastic", hot) rotate([90, 0, 90]) linear_extrude(4, center = true) polygon([[yf - 1, rf + 5], [yf - 1, rf + fin*0.7], [yf + 24, rf + fin*0.7], [yf + 30, rf + 5]]); piece("rudder pin", "steel", steel) translate([0, yf + 2, rf - 8]) cylinder(d = 3, h = 26); } }
  turns([0, 0, 0], [0, 1, 0]) along(ye) { piece("propeller", "printed plastic", gold) { translate([0, 0, 5]) cylinder(d1 = R*0.4, d2 = 8, h = 30); for (i = [0 : blades - 1]) rotate(i*360/blades) hull() for (k = [0 : 2]) translate([R*0.08 + k*(prop/2 - R*0.08 - 6)/2, 0, 16]) rotate([[52, 36, 24][k], 0, 0]) scale([0.4, 1, 0.1]) sphere(d = [14, 34, 18][k]); } piece("shaft", "steel", steel) translate([0, 0, -40]) cylinder(d = 5, h = 60); }
  piece("motor", "bought", steel) along(ye - 88) cylinder(d = 24, h = 50);
  piece("motor mount", "printed plastic", dark) along(ye - 70) linear_extrude(10) difference() { circle(r = rt(1 - 70/tail) - 1); circle(d = 24); }
  piece("shelf", "printed plastic", dark) translate([0, ym + mid/2, -R*0.42]) cube([2*R*0.88, mid - 4, 5], center = true);
  piece("battery pack", "bought", "#ffb21f") translate([0, ym + mid*0.24, -R*0.42 + 20]) cube([50, mid*0.36, 35], center = true);
  piece("pump", "bought", steel) translate([0, ym + mid*0.84, -R*0.42 + 17.5]) cube([24, 45, 30], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, ym + mid*0.58, -R*0.42 + 6.5]) cube([21, 51, 8], center = true);
}
