// Every sort of job the Bench can test. A job without a test here isn't one it can promise.
import type { Measure } from "../types";
import { throws } from "./throws";
import { waits } from "./waits";

export const MEASURES: Record<string, Measure> = Object.fromEntries([throws, waits].map((m) => [m.id, m]));
