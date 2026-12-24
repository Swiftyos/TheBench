// Braided rug
// also: rag rug, plaited rug, oval rug, braided mat, round rug
// Strips of old cloth plaited into a long rope, coiled into an oval and sewn together side by side.
place("floor");
long = 1000;      // how long it is
wide = 700;       // how wide it is
rounds = 6;       // how many rounds of plait there are
thick = 18;       // how thick the plait is
twist = 105;      // how long each twist of the plait is
colours = ["#e9c46a", "#e76f51", "#2a9d8f", "#f4ede0", "#264653"];
w = wide/2/(rounds + 0.6); s = (long - wide)/2; n = 108;
way = [for (i = [0 : n - 1]) let(a = i*360/n, y = sin(a)) [cos(a), y, s*(y >= 0 ? 1 : -1)*min(1, 5*abs(y))]];
path = [[0, 0, 0], [1, 0, 0], [1, 0.45, 0], [0.76, 0.5, 1], [0.24, 0.5, 1], [0, 0.45, 0]];
skin = [for (j = [0 : 5], i = [0 : n - 1]) let(p = j*n, t = ((j + 1)%6)*n, b = (i + 1)%n) [p + i, t + i, t + b, p + b]];
for (k = [0 : rounds - 1]) piece("round of plait", "rope", colours[k%5])
  let(m = round((PI*2*w*(k + 1.1) + 4*s)/twist)*180/n) polyhedron([for (q = path) let(d = w*(k + 0.6 + q[0]), z = thick*q[1], h = thick*0.5*q[2]) for (i = [0 : n - 1]) let(v = way[i]) [d*v[0], d*v[1] + v[2], z + h*pow(abs(sin(i*m + q[0]*110)), 0.6)]], skin);
piece("middle strip", "rope", "#264653") linear_extrude(thick*0.8) polygon([for (v = way) [w*0.6*v[0], w*0.6*v[1] + v[2]]]);
