// Every sort of job the Bench can test. A job without a test here isn't one it can promise.
import type { Measure } from "../types";
import { draws } from "./draws";
import { throws } from "./throws";
import { waits } from "./waits";
import { charges } from "./charges";
import { lasts } from "./lasts";
import { tells } from "./tells";

export const MEASURES: Record<string, Measure> = Object.fromEntries([throws, waits, tells, lasts, charges, draws].map((m) => [m.id, m]));
