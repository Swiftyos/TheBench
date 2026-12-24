// Jack-o'-lantern
// also: carved pumpkin, halloween pumpkin, pumpkin lantern, jack o lantern
// A hollow pumpkin of paper and paste, with a grinning face cut out and yellow tissue paper behind it. A battery tea light makes it glow in the dark.
place("desk");
across = 250;     // how wide it is
height = 200;     // how high it is
ribs = 10;        // how many ribs there are
wall = 8;         // how thick the wall is
eye = 62;         // how wide the eyes are
grin = 170;       // how wide the grin is
R = across/2; H = height; N = ribs*4; floor_ = H*0.07 + wall;
function curve(p, n = 3) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
line = curve([[0.02, 0.07], [0.3, 0], [0.7, 0.06], [0.96, 0.3], [1, 0.54], [0.85, 0.83], [0.5, 0.99], [0.22, 0.95], [0.02, 0.87]]);   // the outline, from the middle of the bottom up to the middle of the top
m = len(line); rib = [0.87, 0.97, 1, 0.97];
function skin(in) = [for (q = line, i = [0 : N - 1]) [cos(i*360/N), sin(i*360/N), 0]*q[0]*(R - in)*rib[i % 4] + [0, 0, in + q[1]*(H - 2*in)]];
outside = skin(0); inside = skin(wall);
sides = concat([[for (i = [0 : N - 1]) i]], [for (j = [0 : m - 2], i = [0 : N - 1]) let (b = (i + 1) % N) [j*N + i, j*N + N + i, j*N + N + b, j*N + b]], [[for (i = [N - 1 : -1 : 0]) (m - 1)*N + i]]);
module hollow() intersection() { polyhedron(inside, sides); translate([-R, -R, floor_]) cube([2*R, 2*R, H]); }
module plug() translate([0, 0, H*0.55]) cylinder(d1 = 2, d2 = across*0.6, h = H*0.55);
module face() translate([0, 0, H*0.45]) rotate(-28) rotate([90, 0, 0]) linear_extrude(across) {
  for (s = [-1, 1]) translate([s*across*0.17, H*0.13]) polygon([[-eye/2, -eye*0.3], [eye/2, -eye*0.3], [-s*eye*0.12, eye*0.5]]);
  polygon([[-eye*0.2, 0], [eye*0.2, 0], [0, eye*0.38]]);
  difference() { scale([1, 0.62]) circle(d = grin); translate([0, grin*0.16]) scale([1.12, 0.52]) circle(d = grin); for (q = [[-0.2, -0.14], [0.2, -0.14], [0, -0.33]]) translate([q[0]*grin, q[1]*grin]) square(grin*0.13, center = true); }
}
piece("pumpkin", "papier-mâché", "#f27c1c") difference() { polyhedron(outside, sides); hollow(); plug(); face(); }
piece("lid", "papier-mâché", "#f27c1c") difference() { intersection() { polyhedron(outside, sides); plug(); } hollow(); }
piece("stem", "papier-mâché", "#5d7a35") translate([0, 0, H*0.87]) linear_extrude(H*0.24, twist = 60, scale = 0.6) circle(d = across*0.14, $fn = 5);
piece("yellow tissue paper", "paper", "#ffd93b") intersection() { hollow(); rotate(-28) translate([-R, -R*0.52, 0]) cube([2*R, 1, H]); }
piece("battery tea light", "bought", "#fff6dc") translate([0, 0, floor_]) { cylinder(d = 38, h = 18); translate([0, 0, 18]) cylinder(d1 = 9, d2 = 1, h = 18); }
