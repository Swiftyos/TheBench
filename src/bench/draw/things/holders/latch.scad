// Latch
// also: sliding bolt, gate latch, door bolt, slide bolt, barrel bolt, wooden latch
// A wooden bolt slides through two guides on the door and into a catch on the post. Its knob stops it sliding right out.
place("wall");
long = 220;       // how long the board on the door is
high = 90;        // how high the boards are
bolt = 44;        // how high the bolt is
thick = 22;       // how thick the wood is
reach = 40;       // how far the bolt goes into the catch
gap = 8;          // how wide the gap beside the door is
holds(10, "a push on the door", "bolt");
t = thick; zc = high/2; cw = reach + 34; x0 = -(long + gap + cw)/2; xd = x0 + long; travel = gap + reach + 2; lip = 12; wood = "#d9a35f"; paint = "#3f7f8c";
module guide(x) piece("guide", "hardwood", paint) translate([x, 0, zc]) rotate([90, 0, 90]) linear_extrude(30, center = true) difference() { translate([-t, 0]) offset(5) offset(-5) polygon([[0, -bolt/2 - lip], [0, bolt/2 + lip + 1], [-t - 1 - lip, bolt/2 + lip + 1], [-t - 1 - lip, -bolt/2 - lip]]); translate([-2*t - 1, -bolt/2]) square([t + 2, bolt + 1]); }
module board(name, x, w) piece(name, "hardwood", wood) translate([x + w/2, 0, zc]) rotate([90, 0, 0]) linear_extrude(t) offset(6) square([w - 12, high - 12], center = true);
board("door board", x0, long); board("post board", xd + gap, cw);
guide(x0 + 30); guide(xd - 26); guide(xd + gap + 22);
slides([-1, 0, 0], by = travel) {
  piece("bolt", "hardwood", "#8f5a30") translate([0, -t, zc]) rotate([90, 0, 0]) linear_extrude(t) polygon([[x0 + 8, -bolt/2], [xd + gap + reach - 8, -bolt/2], [xd + gap + reach, -bolt/2 + 8], [xd + gap + reach, bolt/2 - 8], [xd + gap + reach - 8, bolt/2], [x0 + 8, bolt/2]]);
  piece("knob", "hardwood", "#e07a3f") translate([xd - 62, -2*t, zc]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, -14], [7.5, -14], [7.5, 0], [12, 0], [8.5, 9], [9, 14], [16, 22], [17.5, 30], [15, 37], [8, 42], [0, 43]]);
}
