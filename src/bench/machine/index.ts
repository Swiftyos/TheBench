// Every family of machines the Bench can make.
import type { Family } from "./family";
import { COBOT } from "./families/cobot";
import { CRAFT } from "./families/craft";
import { DRONE } from "./families/drone";
import { HELI } from "./families/heli";
import { JET } from "./families/jet";
import { JETPACK } from "./families/jetpack";
import { LAUNCHER } from "./families/launcher";
import { PLANE } from "./families/plane";
import { ROCKET } from "./families/rocket";
import { VTOL } from "./families/vtol";
export const FAMILIES: Record<string, Family> = Object.fromEntries([DRONE, PLANE, JET, VTOL, HELI, JETPACK, ROCKET, LAUNCHER, CRAFT, COBOT].map((f) => [f.id, f]));
