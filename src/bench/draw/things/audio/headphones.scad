// Headphones
// also: headset, over-ear headphones, wireless headphones, bluetooth headphones, ear defenders with music
// Soft cushions close round your ears, with a small speaker in each. The music comes through the air from your phone, and the battery sits in one cup.
place("body");
head = 168;       // how wide the head is
rise = 104;       // how high the arch goes above the ears
cup = 84;         // how wide the cups are
cushion = 20;     // how thick the cushions are
band = 30;        // how wide the arch is
wall = 2.4;       // how thick the walls are
c = max(cup, 72); deep = 27; xo = head/2 + 12; xc = head/2 + 4; bt = 6; n = 48;
module arch(o, i, y) rotate([90, 0, 0]) linear_extrude(y, center = true) intersection() { difference() { scale([(xo + o)/(rise + o), 1]) circle(r = rise + o, $fn = 60); scale([(xo + i)/(rise + i), 1]) circle(r = rise + i, $fn = 60); } translate([-400, 0]) square([800, 400]); }
translate([0, 0, c/2]) {
  piece("arch", "printed plastic", "#f5f2ea") arch(0, -4, band);
  piece("arch pad", "leather", "#33373d") intersection() { arch(-4, -14, band - 4); translate([0, 0, rise]) cube([head*0.86, 100, rise*1.02], center = true); }
  for (s = [-1, 1]) scale([s, 1, 1]) {
    piece("arm", "aluminium", "#c3c8cc") translate([xo + 1.5, 0, 0]) rotate([90, 0, 90]) linear_extrude(3, center = true) difference() { union() { translate([-9, 0]) square([18, c*0.5 + 18]); circle(d = 26); } }
    turns([xo, 0, 0], [0, 1, 0]) { piece("cup", "printed plastic", "#ff7a3d") translate([xo - deep, 0, 0]) rotate([0, 90, 0]) difference() { hull() { cylinder(d = c, h = deep - 7, $fn = n); cylinder(d = c - 16, h = deep, $fn = n); } translate([0, 0, -1]) cylinder(d = c - 2*wall, h = deep - 7, $fn = n); }
      piece("speaker plate", "printed plastic", "#26282c") translate([xo - deep - 3, 0, 0]) rotate([0, 90, 0]) difference() { cylinder(d = c, h = 3, $fn = n); for (q = [0 : 5]) rotate(q*60) translate([11, 0, -1]) cylinder(d = 6, h = 9); translate([0, 0, -1]) cylinder(d = 7, h = 9); }
      piece("speaker", "bought", "#4a4f57") translate([xo - deep, 0, 0]) rotate([0, 90, 0]) cylinder(d = 40, h = 12);
      piece("cushion", "leather", "#33373d") translate([xo - deep - 3 - cushion, 0, 0]) rotate([0, 90, 0]) rotate_extrude($fn = n) hull() for (x = [c/2 - 15, c/2 - 5], y = [5, cushion - 5]) translate([x, y]) circle(r = 5);
      if (s < 0) piece("battery pack", "bought", "#3d6fb5") translate([xo - 11.5, 0, 0]) cube([6, 44, 34], center = true);
      else { piece("bluetooth board", "bought", "#1f6f4a") translate([xo - 11, 0, 0]) cube([7, 40, 30], center = true); }
      if (s > 0) for (a = [-1, 0, 1]) piece("button", "bought", a ? "#33373d" : "#ffc53d") translate([xo - 16, -c/2*cos(a*20), c/2*sin(a*20)]) rotate([90 - a*20, 0, 0]) { translate([0, 0, -7]) cylinder(d = 6, h = 8); cylinder(d = 9, h = 2.6); } } }
}
