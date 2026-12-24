// Origami crane
// also: paper crane, folded paper bird, origami bird, thousand cranes
// One square of paper folded into a bird, with no cutting and no glue. Pull the tail gently and the wings flap.
place("desk");
sheet = 220;      // how wide the sheet of paper is
wings = 0.5;      // how far each wing reaches, as a share of the sheet
head = 0.4;       // how high the head is, as a share of the sheet
tail = 0.39;      // how high the tail is, as a share of the sheet
paper = 0.8;      // how thick the paper is
s = sheet; red = "#e4372e"; dark = "#b8221f";
module fold(p) { n = cross(p[1] - p[0], p[2] - p[0]); u = n/norm(n)*paper/2; polyhedron([for (q = p) (q*s) - u, for (q = p) (q*s) + u], [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]]); }   // one flat bit of paper between three corners
T = [0, 0, 0.2]; F = [-0.125, 0, 0.07]; K = [0.125, 0, 0.07]; tip = [-0.34, 0, head]; end = [0.36, 0, tail]; nose = tip + [-0.1, 0, -0.07]; back = tip + [0.045, 0, -0.075];
piece("crane", "paper", red) {
  for (y = [-1, 1]) {
    L = [0, y*0.1, 0.085]; b = [0.045, y*0.05, 0.002]; a = [-0.045, y*0.05, 0.002]; m = [0, y*0.09, 0.15];
    fold([T, F, L]); fold([T, L, K]); fold([F, a, L]); fold([a, b, L]); fold([L, b, K]);
    fold([F, tip, [-0.045, y*0.022, 0.165]]); fold([K, end, [0.045, y*0.022, 0.165]]);
    fold([tip, nose, back + [0, y*0.012, 0]]);
    r = [-0.094, y*0.025, 0.07]; q = [0.094, y*0.025, 0.07]; c = [0, y*0.025, 0.168]; e = [-0.05, y*wings*0.6, 0.235]; g = [0.05, y*wings*0.6, 0.235]; w = [0, y*wings, 0.2]; h = [0, y*wings*0.6, 0.245];
    fold([r, c, h]); fold([r, h, e]); fold([c, q, h]); fold([q, g, h]); fold([e, h, w]); fold([h, g, w]);
  }
  fold([[-0.045, -0.05, 0.002], [0.045, -0.05, 0.002], [0.045, 0.05, 0.002]]); fold([[-0.045, -0.05, 0.002], [0.045, 0.05, 0.002], [-0.045, 0.05, 0.002]]);
}
