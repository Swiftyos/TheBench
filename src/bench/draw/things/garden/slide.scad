// Slide
// also: garden slide, playground slide, children's slide, kids slide
// Climb the ladder to the platform and slide down the curved chute. The chute goes flat at the bottom, so nobody lands hard.
place("outside");
height = 1200;    // how high the platform is
run = 2100;       // how far the chute reaches
chute = 460;      // how wide the chute is
end = 230;        // how high the bottom of the chute is
deck = 560;       // how deep the platform is
rail = 620;       // how high the hand rails are
rungs = 5;        // how many steps the ladder has
post = 75;        // how thick the posts are
holds(50, "a child", "platform board");
ply = 18; xp = chute/2 + ply + post/2; up = height + rail; lean = 330;
function Y(t) = -deck/2 - t*run; function Z(t) = t < 0.85 ? end + (height - end)*(1 + cos(t/0.85*180))/2 : end;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module band(a, b) polygon(concat([for (i = [0 : 20]) [Y(i/20), Z(i/20) + a]], [for (i = [20 : -1 : 0]) [Y(i/20), Z(i/20) + b]]));
piece("slide bed", "steel", "#f2c230") side(chute) band(-2, 0);
for (s = [-1, 1]) {
  piece("chute side", "plywood", "#e4572e") translate([s*(chute + ply)/2, 0, 0]) side(ply) band(-70, 110);
  for (y = [-1, 1]) piece("post", "wood", "#c08a50") translate([s*xp, y*(deck - post)/2, up/2]) cube([post, post, up], center = true);
  for (z = [height + 200, up - 23.5]) piece("hand rail", "wood", "#2f8fb5") translate([s*xp, 0, z]) cube([47, deck - 2*post, 47], center = true);
  piece("platform bearer", "wood", "#8a5a34") translate([s*xp, 0, height - 22 - 50]) cube([47, deck - 2*post, 100], center = true);
  piece("chute leg", "wood", "#c08a50") translate([s*xp, Y(0.92), (end + 20)/2]) cube([post, post, end + 20], center = true);
  piece("middle leg", "wood", "#c08a50") translate([s*xp, Y(0.45), Z(0.45)/2]) cube([post, post, Z(0.45)], center = true);
  piece("ladder side", "wood", "#c08a50") translate([s*(xp - post/2 - 23.5), 0, 0]) side(47) polygon([[deck/2 + lean, 0], [deck/2 + lean + 100, 0], [deck/2 + 100, height - 22], [deck/2, height - 22]]);
}
for (i = [1 : rungs]) { t = i/(rungs + 1); piece("step", "wood", "#e2c08d") translate([0, deck/2 + 50 + lean*(1 - t), t*height]) cube([2*xp - post - 94, 100, 22], center = true); }
for (i = [0 : 3]) piece("platform board", "wood", "#e2c08d") translate([0, -deck/2 + deck*(i + 0.5)/4, height - 11]) cube([i == 0 || i == 3 ? 2*xp - post : 2*xp + post, deck/4 - 5, 22], center = true);
for (y = [0.45, 0.92]) piece("cross bar", "wood", "#8a5a34") translate([0, Y(y), Z(y) - 70 - 23.5]) cube([2*xp - post, 47, 47], center = true);
