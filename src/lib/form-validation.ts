import { z } from "zod";

/** HTML number inputs submit strings. A blank field must not become zero. */
export function formWholeNumber(min: number, max: number) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number.")
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));
}
