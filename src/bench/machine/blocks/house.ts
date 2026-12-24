// Furniture, and motors for things a house already has. Every board is one real board with its cut size. A door, window, curtain or blind that's already there is drawn and weighed so the test is honest, and never goes on the shopping list.
// The parts are in house/. They load in this order, which is the order their kinds are listed in.
export { after, finish } from "./charge";
export { span } from "./house/common";
export { sagOf, boardFor, shelfLoad, tipsAt, watcher, tabbed, panelWire, panelName, mine, unswitch, socket, letIn, supply, weighs, against, UNDER, inTheWay, bystander, said } from "./house/boards";
export { openings } from "./house/cabinet";
import "./house/tables";
export { deskFrame } from "./house/liftdesk";
export { takes, strapped, stuck, placed, APART, warmPair, tiles, spread, layers, stow, load, M3, rim, breathes, COOLS, FAN, FANDEEP, blower, cooled, WORM, wormMotor, turner, pinned, napping, nap, dozing, sleepy, type Pile, type Patch } from "./house/housing";
export { curtainPull, charger, blindLift, toward } from "./house/windows";
export { lockTurn, linkage, slowest, stayed, swinger } from "./house/doors";
export { without, furniture, EVERY, CORDLESS, fitting } from "./house/extras";
