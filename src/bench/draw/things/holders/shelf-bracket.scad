// Shelf bracket
// also: shelf support, wooden bracket, corbel, bracket for a shelf, angle bracket
// An upright on the wall, an arm under the shelf, and a curved brace between them that carries the weight down to the wall.
place("wall");
reach = 230;      // how far the arm sticks out
height = 260;     // how high the upright is
thick = 27;       // how thick the wood is
wide = 40;        // how wide the pieces are
brace = 45;       // how wide the brace is
holds(30, "half a shelf of books", "arm");
zl = height*0.14; xo = reach - 34; zt = height - wide; p1 = [wide, zl]; p4 = [xo, zt]; q = (p1 + p4)/2 + [-0.3*(xo - wide), 0.3*(zt - zl)];
module side() rotate([90, 0, -90]) linear_extrude(thick, center = true) children();
piece("upright", "hardwood", "#a9713b") difference() { side() offset(4) offset(-4) union() { square([wide, height - wide]); translate([0, height - wide - 10]) square([wide, 10.01]); }
  for (z = [height*0.12, height*0.62]) translate([0, -wide - 1, z]) { rotate([-90, 0, 0]) cylinder(d = 5, h = wide + 2); rotate([-90, 0, 0]) cylinder(d = 11, h = wide - 14); } }
piece("arm", "hardwood", "#c98f52") side() offset(4) offset(-4) polygon([[0, height - wide], [reach - 26, height - wide], [reach, height - wide + 22], [reach, height], [0, height]]);
piece("brace", "hardwood", "#8f5a30") side() polygon(concat([[wide, zl + brace*1.3], [xo - brace*1.3, zt]], [for (t = [0 : 0.1 : 1.01]) (1 - t)*(1 - t)*p4 + 2*t*(1 - t)*q + t*t*p1]));
