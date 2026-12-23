// End cap
// also: cap or plug, tube cap, tube plug, pipe plug, end plug, chair leg cap, cap, plug
// A plug for the open end of a tube. Its thin ribs bend as you push it in, and then they grip the tube from inside.
place("desk");
tube = 40;        // how wide the tube is
thin = 1.5;       // how thick the tube's wall is
head = 5;         // how thick the head is
deep = 26;        // how deep the plug is
ribs = 5;         // how many ribs there are
wall = 2.5;       // how thick the plug's wall is
ri = tube/2 - thin; r0 = ri - 2.2; p = (deep - 5)/ribs; H = head + deep; $fn = 72;
piece("end cap", "printed plastic", "#d1495b") difference() {
  rotate_extrude() polygon(concat([[0, 0], [tube/2 - 2.5, 0], [tube/2 - 0.8, 0.7], [tube/2, 2.4], [tube/2, head], [r0, head]],
    [for (k = [0 : 4*ribs - 1]) let (i = floor(k/4), q = [[0, 0.2], [2.5, 0.52], [2.5, 0.68], [0, 0.62]][k % 4]) [r0 + q[0], head + (i + q[1])*p]],
    [[r0, H - 3], [r0 - 1.4, H], [r0 - wall, H], [r0 - wall, head - 1.5], [0, head - 1.5]]));
  for (i = [0 : 3]) rotate(i*90 + 45) translate([r0, 0, head + deep*0.35 + 50]) cube([14, 2.4, 100], center = true);
}
