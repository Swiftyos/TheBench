// Vase
// also: flower vase, ceramic vase, clay vase, urn
// A tall clay pot with a round belly, a slim neck and a lip that opens out, for a bunch of flowers.
place("desk");
height = 300;     // how high it is
belly = 170;      // how wide the belly is
neck = 62;        // how wide the neck is
lip = 104;        // how wide the lip is
foot = 92;        // how wide the foot is
wall = 6;         // how thick the clay is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
H = height - wall/2;
line = concat([[foot/2, 0]], curve([[foot/2, 5], [belly*0.42, H*0.17], [belly/2, H*0.38], [belly*0.42, H*0.56], [neck*0.62, H*0.73], [neck/2, H*0.83], [neck*0.56, H*0.92], [lip/2, H]]));   // the outside from the foot up: how far out, how high
module side(up) polygon(concat([[-40, 0]], line, [[lip/2 + up*0.6, H + up], [-40, H + up]]));
piece("vase", "clay", "#2f6f9f") rotate_extrude() {
  difference() { side(0); offset(-wall) side(wall + 2); }
  translate([lip/2 - wall/2, H]) circle(d = wall);
  for (k = [0 : 2]) translate([belly*0.405 - k*belly*0.03, H*0.575 + k*H*0.022]) circle(d = 4);
}
