// Shadow box
// also: layered paper art, paper cut light box, box frame, 3D picture
// A deep frame with sheets of card cut into hills and trees, one behind the other. Strips of lights at the back make it glow like an evening sky.
place("desk");
width = 260;      // how wide it is
height = 320;     // how high it is
depth = 78;       // how deep it is
layers = 5;       // how many layers of card there are
board = 9;        // how thick the wood is
w = width - 2*board; h = height - 2*board; front = -depth/2; gap = (depth - 34)/layers;
colours = ["#1b2747", "#2f4a78", "#5b6ca6", "#a4709e", "#e58a74", "#f5b183", "#f8c79a"];
module cut(i) translate([0, front + 6 + i*gap, board]) rotate([90, 0, 0]) linear_extrude(1) children();
module fir(x, z, t) translate([x, z]) for (k = [0 : 3]) polygon([[-t*(0.2 - k*0.035), t*k*0.21], [t*(0.2 - k*0.035), t*k*0.21], [0, t*(k*0.21 + 0.36)]]);
function ground(i, x) = h*(0.13 + 0.105*i) + h*0.035*sin(x/w*(300 + i*130) + i*95);   // how high the ground of a layer is
for (s = [-1, 1]) piece("side", "plywood", "#2a2d33") translate([s*(width - board)/2, 0, height/2]) cube([board, depth, height], center = true);
for (z = [board/2, height - board/2]) piece("top and bottom", "plywood", "#2a2d33") translate([0, 0, z]) cube([w, depth, board], center = true);
piece("card window", "card", "#fbf4e4") translate([0, front + 2.5, height/2]) rotate([90, 0, 0]) linear_extrude(1) difference() { square([w, h], center = true); square([w - 26, h - 26], center = true); }
for (i = [0 : layers - 1]) piece("card layer", "card", colours[i]) cut(i) {
  polygon(concat([[w/2, 0], [-w/2, 0]], [for (k = [0 : 20]) [-w/2 + w*k/20, ground(i, -w/2 + w*k/20)]]));
  if (i == 0) for (t = [[-0.41, 0.5], [-0.3, 0.36], [0.42, 0.42], [0.31, 0.27]]) fir(t[0]*w, ground(0, t[0]*w) - 5, h*t[1]);
  if (i == 1) for (t = [[-0.14, 0.22], [0.19, 0.26], [-0.02, 0.15]]) fir(t[0]*w, ground(1, t[0]*w) - 5, h*t[1]);
}
piece("paper sky", "paper", "#ffe0ad") cut(layers) translate([-w/2, 0]) square([w, h]);
piece("paper moon", "paper", "#fffbe8") translate([w*0.14, front + 5 + layers*gap - 1, board + h*0.8]) rotate([90, 0, 0]) cylinder(d = w*0.27, h = 1);
for (s = [-1, 1], i = [0 : layers - 1]) piece("foam spacer", "foam", "#f4f4f0") translate([s*(w/2 - 4), front + 6 + (i + 0.5)*gap - 0.5, board + h*0.06]) cube([8, gap - 1, h*0.09], center = true);
piece("back", "plywood", "#d9b382") translate([0, depth/2 - 3, height/2]) cube([w, 6, h], center = true);
for (x = [-0.33, 0.33]) piece("LED strip", "bought", "#fff3c4") translate([x*w, depth/2 - 7.5, height/2]) cube([10, 3, h*0.8], center = true);
piece("battery box", "bought", "#26282c") translate([0, depth/2 - 6 - 8, board + 31]) cube([58, 16, 62], center = true);
piece("switch", "bought", "#e4372e") translate([w*0.36, depth/2 + 3, height*0.16]) cube([13, 6, 20], center = true);
