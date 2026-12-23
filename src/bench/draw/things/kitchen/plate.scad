// Plate
// also: dinner plate, ceramic plate, side plate, dish
// A flat round plate with a raised rim, thrown in clay. A ring underneath keeps it steady.
place("desk");
across = 270;     // how wide the plate is
height = 26;      // how high the rim is
rim = 38;         // how wide the rim is
thick = 6;        // how thick the clay is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = across/2; well = R - rim; low = 4;
line = curve([[0, low], [well - 26, low], [well - 6, low + 4], [well + 3, height*0.52], [well + rim*0.5, height*0.7], [R - thick/2, height - thick]]);   // the underside, from the middle out
piece("plate", "clay", "#3f8fa3") rotate_extrude() {
  polygon(concat(line, [for (i = [len(line) - 1 : -1 : 0]) [line[i][0], line[i][1] + thick]]));
  translate([R - thick/2, height - thick/2]) circle(d = thick);
  polygon([[well - 30, 0], [well - 24, 0], [well - 20, low + 2], [well - 34, low + 1]]);
  for (k = [0 : 2]) translate([well + 9 + k*3.5, height*0.6 + thick - 0.7 + k*0.55]) circle(d = 2);
}
