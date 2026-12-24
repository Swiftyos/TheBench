// String lights
// also: festoon lights, party lights, fairy lights, patio lights, garland of lights
// A cable that hangs in a bow between two hooks, with a coloured bulb every hand's width. It runs from a small battery box.
place("hung");
length = 1100;    // how far apart the hooks are
sag = 210;        // how far the middle hangs down
bulbs = 8;        // how many bulbs there are
bulb = 70;        // how big the bulbs are
cable = 6;        // how thick the cable is
colours = ["#ffcf4a", "#ff5f4a", "#4fb3ff", "#7ccf5f"];
function z(x) = sag*(4*x*x/(length*length));   // how high the cable is at some place
module bit(a, b) hull() { translate([a, 0, z(a)]) sphere(d = cable); translate([b, 0, z(b)]) sphere(d = cable); }
step = length/(bulbs + 1);
piece("cable", "bought", "#26282c") for (i = [0 : 27]) bit(-length/2 + i*length/28, -length/2 + (i + 1)*length/28);
for (i = [0 : bulbs - 1]) { x = -length/2 + (i + 1)*step;
  piece("bulb holder", "bought", "#26282c") translate([x, 0, z(x) - 33 - cable*0.2]) { cylinder(d = 28, h = 26); translate([0, 0, 26]) cylinder(d1 = 28, d2 = 12, h = 8); }
  piece("light bulb", "bought", colours[i % 4]) translate([x, 0, z(x) - 33 - cable*0.2]) { translate([0, 0, -10]) cylinder(d1 = 34, d2 = 20, h = 10); translate([0, 0, -8 - bulb*0.46]) sphere(d = bulb); }
}
for (s = [-1, 1]) piece("hook", "bought", "#a9adb1") translate([s*length/2, 0, sag + 6]) { rotate([0, 90, 0]) rotate_extrude() translate([9 + cable/2, 0]) circle(d = 6); translate([0, 0, 9 + cable/2]) cylinder(d = 6, h = 40); translate([0, 0, 40 + cable/2]) cylinder(d = 22, h = 4); }
piece("battery box", "bought", "#3a3d40") translate([-length/2, 0, sag - cable/2 - 40]) cube([62, 24, 80], center = true);
piece("switch", "bought", "#e4572e") translate([-length/2, -14, sag - cable/2 - 26]) cube([12, 6, 20], center = true);
