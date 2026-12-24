// Every way of making a part that the Bench knows. Each one looks at the same question, where the part has to hold and what pushes on it, and says what it would cost made its way, or why it can't be.
import type { Way } from "../types";
import { cover } from "./cover";
import { fit } from "./fit";
import { print } from "./print";
import { sheet } from "./sheet";

export const WAYS: Way[] = [fit, sheet, print, cover];
