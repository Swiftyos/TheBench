// Hose adapter
// also: hose connector, barbed fitting, hose reducer, hose coupler, tube adapter, pipe adapter, vacuum hose adapter
// A printed tube that joins two hoses of different sizes. Each hose pushes on over the barbs, and they stop it sliding off.
place("desk");
big = 32;         // how wide the big hose is
little = 19;      // how wide the small hose is
wall = 2.5;       // how thick the wall is
barbs = 4;        // how many barbs there are at each end
long = 36;        // how long each end is
grip = 10;        // how thick the grip in the middle is
p = long/(barbs + 0.4); H = 2*long + grip; r1 = big/2 - 1; r2 = little/2 - 1; $fn = 72; n = 3*barbs;
function barb(k) = [[0, 0], [1.9, 0.82], [0, 0.9]][k % 3];
piece("adapter", "printed plastic", "#2f7fb8") difference() {
  union() {
    rotate_extrude() polygon(concat([[0, 0]], [for (k = [0 : n - 1]) [r1 + barb(k)[0], (floor(k/3) + barb(k)[1])*p]], [[r1, long + grip/2], [r2, long + grip/2]], [for (j = [0 : n - 1]) let (k = n - 1 - j) [r2 + barb(k)[0], H - (floor(k/3) + barb(k)[1])*p]], [[0, H]]));
    translate([0, 0, long]) intersection() { linear_extrude(grip) circle(r = r1 + 9, $fn = 6); rotate_extrude() polygon([[0, 0], [r1 + 6.6, 0], [r1 + 9.2, 2], [r1 + 9.2, grip - 2], [r1 + 6.6, grip], [0, grip]]); }
  }
  rotate_extrude() polygon([[0, -1], [r1 - wall, -1], [r1 - wall, long - 4], [r2 - wall, long + grip], [r2 - wall, H + 1], [0, H + 1]]);
}
