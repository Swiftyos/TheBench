// For a connected model that can draw: how a drawing is written, and what it's told about one it has sent. The words are the same ones a bigger model gets on the page.
import { numbered, told } from "../draw/check";
import type { Schema } from "../tools/tool";
import { DRAW, DRAWN, heard, slanted, whereabouts, type Seen } from "./drawn";

const text = (maxLength: number, description: string) => ({ type: "string", maxLength, description });
const INPUT: Schema = { type: "object", additionalProperties: false, properties: {
  words: text(1000, "For something new: what the person asked for, word for word."), thing: text(80, "For something new: what it is, in one to four plain words."), works: text(300, "One plain sentence on how it does its job."), who: text(120, "Who it's for, only if the person said, such as \"my mother\" or \"a boy of six\"."), for_baby: { type: "boolean", description: "True if a baby or a child under three will be in it, on it, carried by it or kept safe by it, or if it's a child's seat for a car or a bike. Leave it out for toys, clothes and things that only stand nearby." },
  program: text(24000, "The whole drawing, as a program."), id: text(60, "To change a drawing: the id it was given."), lines: text(12000, "To change a drawing: only the lines that change, each with its number, such as \"12: the new line 12\". \"12+:\" and a line adds one after line 12, and \"12:\" with nothing after it drops line 12."), name: text(80, "A short name for it."),
} };
export const DRAWS = { title: "Draw a design", input: INPUT, description: "For models that can write a drawing as a short program, when start_design has no kind for what the person wants. Send \"words\" and \"thing\" first and it answers with how to write one. Then send the program: the Bench builds it, checks it, and says what's wrong with the line it's in and the move that would cure it. Send only the lines that change until nothing is wrong. With an id and nothing else it shows a drawing that's there." };
const again = (id: string) => `Next: call draw_design with "id": "${id}" and, in "lines", only the lines that change.`;
/** How to write one, with four finished drawings to go by. */
export const howToDraw = (thing: string): string => `${DRAW}\n\n${DRAWN.map(([ask, prog]) => `Asked for: ${ask}\n${prog}`).join("\n\n")}\n\nNow draw this: ${thing}.\n\nNext: call draw_design again with the same "words" and "thing", and the drawing in "program".`;
/** A drawing that's there, to be changed. */
export const showDrawing = (id: string, name: string, prog: string): string => `The drawing of ${name}, with its line numbers:\n${numbered(prog)}\n\n${again(id)}`;
/** What the bench found when it built it. */
export const saysWrong = (id: string, prog: string, at: Seen): string => { const l = heard(prog, at), where = whereabouts(prog, l); return `${at.broke ? "It doesn't go together yet." : "It goes together, but it isn't right yet."} This is what's wrong:\n${told(prog, l)}${where ? `\n\nWhere those are now, in mm, a long one by the middle of its two ends:\n${where}` : ""}${slanted(prog, l)}\n\nThe drawing with its line numbers:\n${numbered(prog)}\n\n${again(id)}`; };
