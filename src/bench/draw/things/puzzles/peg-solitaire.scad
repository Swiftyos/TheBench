// Peg solitaire
// also: marble solitaire, solitaire board, brainvita, jumping marble game
// A round wooden board with 33 hollows and a marble in all but the middle one. Jump one marble over another and take it off, until only one is left.
place("desk");
across = 260;     // how wide the board is
thick = 18;       // how thick the board is
marble = 18;      // how big the marbles are
apart = 28;       // how far apart the hollows are
groove = 14;      // how wide the groove round the edge is
R = across/2; deep = marble*0.4; colours = ["#d8262c", "#2f7fd0", "#f2b632", "#2f9e5a", "#f4f1e6"];
spots = [for (i = [-3 : 3], j = [-3 : 3]) if (min(abs(i), abs(j)) < 2) [i, j]];
piece("board", "hardwood", "#8a4f26") difference() {
  rotate_extrude() difference() { polygon([[0, 0], [R - 8, 0], [R, 7], [R, thick - 4], [R - 4, thick], [0, thick]]); translate([R - groove, thick]) circle(d = groove); }
  for (s = spots) translate([s[0]*apart, s[1]*apart, thick - deep]) cylinder(d1 = 0.1, d2 = 2*deep + 2, h = deep + 1, $fn = 16);
}
for (s = spots) if (norm(s) > 0) piece("marble", "bought", colours[(s[0]*2 + s[1]*3 + 15) % 5]) translate([s[0]*apart, s[1]*apart, thick - deep + marble*0.707]) sphere(d = marble);
