import { ApiError } from "../../api/client";

// The UI picks the words; api/ only reports the status (F30). 401 never reaches here: client.ts signs you out.
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Can't reach ByteBites right now. Please try again.";
  if (error.status === 409) return "That email is already used by another account.";
  if (error.status === 404) return "That address no longer exists. Refresh the page.";
  if (error.status === 422) return "Please fix the highlighted fields.";
  return "Something went wrong. Please try again.";
}

export type Feedback = { error: string | null; fieldErrors: Record<string, string> };

export const NO_FEEDBACK: Feedback = { error: null, fieldErrors: {} };

export const toFeedback = (error: unknown): Feedback => ({
  error: errorMessage(error),
  fieldErrors: error instanceof ApiError ? error.fieldErrors : {},
});
