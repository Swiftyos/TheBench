// Every way of making a part that the Bench knows. Each one looks at the same question, where the part has to hold and what pushes on it, and says what it would cost made its way, or why it can't be.
import type { Way } from "../types";
import { cover } from "./cover";
import { fit } from "./fit";
import { print } from "./print";
import { sheet } from "./sheet";

export const WAYS: Way[] = [fit, sheet, print, cover];
/** The ones the app itself uses. It's empty until the first three designs come through every check with real parts: a design worked out by half a list would only come back as "it can't be made". Until then a wish goes to the designer that draws. */
export const OPEN: Way[] = [];
