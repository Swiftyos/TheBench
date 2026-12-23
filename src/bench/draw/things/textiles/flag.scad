// Flag
// also: garden flag, waving flag, flag on a pole, club flag, camp flag
// A cloth flag sewn from four bright squares with a heart in the middle, blowing in the wind. It slides over a wooden pole that you hold or push into the ground.
place("hand");
long = 460;       // how long the flag is
high = 300;       // how high the flag is
pole = 900;       // how long the pole is
thick = 18;       // how thick the pole is
wave = 26;        // how deep each wave is
heart = 150;      // how big the heart is
cloth = 2;        // how thick the cloth is
n = 36; z0 = pole - high - 20; r = thick/2; x0 = r + cloth; colours = ["#1f9a94", "#ffc93c", "#ff7f50", "#8a5cc2"];
/* The flag seen from above: calm at the pole, wavier towards the loose end. */
function y(t) = wave*(0.25 + 0.75*t)*sin(t*560)*min(1, t*5);
module wavy(a, b, i0, i1) polygon(concat([for (i = [i0 : i1]) let(t = i/n) [x0 + t*long, y(t) + a]], [for (i = [i1 : -1 : i0]) let(t = i/n) [x0 + t*long, y(t) + b]]));
for (i = [0, 1], j = [0, 1]) piece("quarter", "cotton", colours[i + 2*j]) translate([0, 0, z0 + j*high/2]) linear_extrude(high/2) wavy(-cloth/2, cloth/2, i*n/2, (i + 1)*n/2);
piece("heart", "felt", "#fffaf0") intersection() { translate([0, 0, z0]) linear_extrude(high) wavy(-cloth/2 - 1.5, -cloth/2, 0, n); translate([x0 + long/2, 0, z0 + high*0.52]) rotate([90, 0, 0]) linear_extrude(400, center = true) polygon([for (t = [0 : 10 : 350]) heart/34*[16*pow(sin(t), 3), 13*cos(t) - 5*cos(2*t) - 2*cos(3*t) - cos(4*t)]]); }
piece("sleeve", "canvas", "#fffaf0") translate([0, 0, z0]) linear_extrude(high) difference() { circle(r = r + cloth); circle(r = r); }
piece("pole", "wood", "#c08a4e") cylinder(d = thick, h = pole);
piece("ball", "wood", "#e4344f") difference() { translate([0, 0, pole + 9]) sphere(d = thick*1.9); cylinder(d = thick, h = pole); }
piece("point", "wood", "#8a5a34") translate([0, 0, -40]) cylinder(d1 = 4, d2 = thick, h = 40);
