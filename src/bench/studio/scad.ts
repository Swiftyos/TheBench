// Tells a drawing from a sentence about one, without loading everything it takes to read it.
const SHAPES = /\b(?:cube|cylinder|sphere|linear_extrude|rotate_extrude|polyhedron|piece|hull|minkowski)\s*\(/, WORDS = /(?:^|[\s;{}])(?:module\s+\w+\s*\(|translate\s*\(|rotate\s*\(|difference\s*\(|union\s*\(|for\s*\(|piece\s*\(|[A-Za-z_$]\w*\s*=\s*[^=\n]+;)/;
/** Whether some text is a drawing and not a sentence about one. */
export const isProgram = (t: string) => t.length > 12 && SHAPES.test(t) && /;/.test(t) && (WORDS.test(t) || /\)\s*;/.test(t));
