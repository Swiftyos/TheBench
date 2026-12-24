// Pepper mill
// also: pepper grinder, salt mill, spice mill
// A turned wooden tower full of peppercorns. Twist the head and a steel rod turns the grinder in the foot.
place("desk");
height = 230;     // how high it is
foot = 64;        // how wide the foot is
waist = 40;       // how wide the waist is
head = 58;        // how wide the head is
bore = 26;        // how wide the hole down the middle is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
f = foot/2; w = waist/2; q = head/2; B = height*0.68; T = height - 16 - B;
piece("body", "hardwood", "#8a4a26") rotate_extrude() polygon(concat([[bore/2, 0]], curve([[f - 2, 0], [f, 4], [f, B*0.13], [f*0.86, B*0.18]], 4), curve([[f*0.94, B*0.21], [w*1.05, B*0.42], [w, B*0.62], [w*1.12, B*0.82]]), curve([[q*0.92, B*0.88], [q*0.96, B*0.94], [q*0.8, B]], 4), [[bore/2, B]]));
turns([0, 0, B], [0, 0, 1]) {
  piece("head", "hardwood", "#8a4a26") translate([0, 0, B]) rotate_extrude() polygon(concat([[0, 0]], curve([[q*0.8, 0], [q*0.92, T*0.08], [q*0.6, T*0.2]], 4), curve([[q*0.62, T*0.22], [q, T*0.5], [q*0.86, T*0.8], [q*0.4, T*0.98], [0, T]])));
  piece("rod", "steel", "#b9bec5") translate([0, 0, 20]) cylinder(d = 6, h = height - 20);
  piece("brass knob", "bought", "#e0b23c") translate([0, 0, B + T]) rotate_extrude() polygon([[0, 0], [6, 0], [6, 3], [10, 7], [9, 13], [0, 16]]);
}
piece("grinder", "bought", "#8d9194") translate([0, 0, 2]) cylinder(d = bore, h = 18);
