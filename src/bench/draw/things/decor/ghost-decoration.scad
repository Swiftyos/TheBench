// Ghost decoration
// also: halloween ghost, hanging ghost, spooky ghost, sheet ghost
// White cloth draped over a foam ball, so that it falls in folds. Black felt eyes and a mouth turn it into a ghost, and it hangs by a thread.
place("hung");
height = 300;     // how high the ghost is
hem = 235;        // how wide the bottom is
head = 140;       // how wide the head is
folds = 8;        // how many folds there are
thread = 130;     // how long the thread is
r = head/2; N = folds*8; c = height - r; neck = c - r*0.2; cloth = 2.5;
line = concat([for (i = [0 : 6]) let (t = i/6) [hem/2 + (r*0.985 - hem/2)*pow(t, 0.7), neck*t]], [for (a = [0 : 13 : 78]) [r*cos(a), c + r*sin(a)]], [[1, height]]);   // the outline from the hem up to the top of the head
wave = [for (q = line) 0.17*pow(max(0, 1 - 1.15*q[1]/neck), 0.8)];
module drape(o) { m = len(line); polyhedron([for (j = [0 : m - 1], i = [0 : N - 1]) let (q = line[j], a = i*360/N, k = (q[0] - (j == m - 1 ? 0 : o))*(1 + wave[j]*cos(folds*a))) [k*cos(a), k*sin(a), o > 0 && j == 0 ? -1 : q[1] - (q[1] > c ? o*(q[1] - c)/r : 0)]],
  concat([[for (i = [0 : N - 1]) i]], [for (j = [0 : m - 2], i = [0 : N - 1]) let (b = (i + 1) % N) [j*N + i, j*N + N + i, j*N + N + b, j*N + b]], [[for (i = [N - 1 : -1 : 0]) (m - 1)*N + i]])); }
module on_face() intersection() { translate([0, 0, c]) difference() { sphere(r = r + 2); sphere(r = r); } translate([0, 0, c]) rotate([90, 0, 0]) linear_extrude(head) children(); }
piece("cloth", "cotton", "#fbfbf8") difference() { drape(0); drape(cloth); for (i = [0 : folds - 1]) rotate((i + 0.5)*360/folds) translate([hem*0.25, 0, 0]) rotate([0, 90, 0]) cylinder(d = hem*0.17, h = hem*0.5, $fn = 16); }
for (s = [-1, 1]) piece("felt eye", "felt", "#17181a") on_face() translate([s*head*0.19, head*0.19]) scale([0.72, 1]) circle(d = head*0.27);
piece("felt mouth", "felt", "#17181a") on_face() translate([0, -head*0.05]) scale([0.85, 1]) circle(d = head*0.22);
piece("foam ball", "foam", "#ffffff") translate([0, 0, height - cloth - r*0.8]) sphere(r = r*0.8);
piece("thread", "rope", "#26282c") translate([0, 0, height - 0.5]) cylinder(d = 2, h = thread);
