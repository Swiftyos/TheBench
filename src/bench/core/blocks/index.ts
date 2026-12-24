// Every block there is. The designer looks them up by what they do, never by name.
import type { Block } from "../types";
import { arm } from "./arm";
import { beltAxis } from "./belt-axis";
import { feet } from "./feet";
import { motorBoard } from "./motor-board";
import { page } from "./page";
import { penLift } from "./pen-lift";
import { pin } from "./pin";
import { rubberFeet } from "./rubber-feet";
import { cell } from "./cell";
import { ear } from "./ear";
import { enclose } from "./enclose";
import { smallComputer } from "./small-computer";
import { wallPower } from "./wall-power";

export const BLOCKS: Record<string, Block> = Object.fromEntries([arm, pin, rubberFeet, feet, beltAxis, penLift, page, ear, smallComputer, motorBoard, cell, wallPower, enclose].map((b) => [b.id, b]));
/** The blocks that do this. */
export const doing = (does: string): Block[] => Object.values(BLOCKS).filter((b) => b.does.includes(does));
