// Balloon arch
// also: party arch, balloon garland, birthday arch, wedding balloon arch
// Balloons tied in threes round a bent plastic pipe, each three turned to sit between the last. Boxes of sand hold the ends down.
place("floor");
width = 1900;     // how wide the arch is
height = 2000;    // how high the arch is
balloon = 190;    // how big the balloons are
pipe = 32;        // how thick the pipe is
box = 420;        // how wide each box is
R = width/2; leg = height - R; r = balloon/2; d = r*0.98 + pipe/2; step = sqrt(4*r*r - d*d)*1.08; L = 2*leg + PI*R; n = floor((L - 420)/step); c = ["#ff6f91", "#ffc93c", "#4fc3dc", "#ffffff", "#b58be0"];
function at(s) = s < leg ? [-R, s, 0] : s > leg + PI*R ? [R, L - s, 180] : let (a = 180 - (s - leg)/(PI*R)*180) [R*cos(a), leg + R*sin(a), 180 - a];   // where we are after going so far along the pipe, and which way it points
piece("bendy pipe", "bought", "#f1f1ec") { for (s = [-1, 1]) translate([s*R, 0, 60]) difference() { cylinder(d = pipe, h = leg - 60 + 0.1); translate([0, 0, -1]) cylinder(d = pipe - 4, h = leg); } translate([0, 0, leg]) rotate([90, 0, 0]) rotate_extrude(angle = 180) translate([R, 0]) difference() { circle(d = pipe); circle(d = pipe - 4); } }
for (s = [-1, 1]) translate([s*R, 0, 0]) { piece("box", "wood", "#e8b45c") difference() { translate([-box/2, -box/2, 0]) cube([box, box, 170]); translate([-box/2 + 18, -box/2 + 18, 18]) cube([box - 36, box - 36, 200]); } piece("sand", "sand", "#d8c294") difference() { translate([-box/2 + 18, -box/2 + 18, 18]) cube([box - 36, box - 36, 130]); translate([0, 0, 60]) cylinder(d = pipe, h = 200); } }
for (i = [0 : n - 1]) { q = at(210 + r*0.4 + i*(L - 420 - r*0.8)/(n - 1)); translate([q[0], 0, q[1]]) rotate([0, q[2], 0]) for (k = [0 : 2]) rotate(k*120 + i*60) translate([d, 0, 0]) piece("balloon", "bought", c[(i*2 + k) % 5]) sphere(r = r, $fn = 18); }
