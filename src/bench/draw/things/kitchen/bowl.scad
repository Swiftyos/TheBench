// Bowl
// also: salad bowl, wooden bowl, fruit bowl, turned bowl, serving bowl
// A wide round bowl turned from one block of wood, on a small foot so it doesn't rock.
place("desk");
across = 280;     // how wide the bowl is
height = 100;     // how high it is
wall = 8;         // how thick the wall is
foot = 110;       // how wide the foot is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = across/2; f = foot/2; lip = height - wall/2;
line = curve([[f - 2, 8], [R*0.64, height*0.2], [R*0.86, height*0.46], [R*0.97, height*0.78], [R, lip]]);   // the outside from the foot up: how far out, how high
module side(up) polygon(concat([[-40, 8]], line, [[R, lip + up], [-40, lip + up]]));
piece("bowl", "hardwood", "#b9783f") rotate_extrude() {
  difference() { side(0); offset(-wall) side(wall + 1); }
  translate([R - wall/2, lip]) circle(d = wall);
  polygon([[f - 9, 0], [f - 1, 0], [f, 2], [f - 2, 9], [f - 12, 9]]);
}
