// What a server action hands back to its form (useActionState). Not a "use server" file: it exports plain helpers and a type.
import type { AdminFailure } from "@/server/admin";

export interface FormState {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  /** The submitted text values, echoed back so React's automatic form reset does not erase what the admin typed. */
  values?: Record<string, string>;
}

export function successState(message: string): FormState {
  return { ok: true, message };
}

export function failureState(failure: AdminFailure, formData?: FormData): FormState {
  return { ok: false, message: failure.message, fieldErrors: failure.fieldErrors, values: formData && stringValues(formData) };
}

export const NO_DATABASE_STATE: FormState = {
  ok: false,
  message: "Veritabanı yapılandırılmamış (DATABASE_URL eksik).",
};

function stringValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) if (typeof value === "string") values[key] = value;
  return values;
}

/** A text field from a submitted form ("" when absent). Ids come from hidden inputs and are validated by the services. */
export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
