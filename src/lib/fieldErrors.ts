import type { z } from "zod";

/** 項目名 → 文言。1つの項目に複数のエラーがあれば、最初の1つを使う */
export const fieldErrors = (error: z.ZodError): Record<string, string> => {
  const errors: Record<string, string> = {};
  for (const { path, message } of error.issues) errors[path.join(".")] ??= message;
  return errors;
};
