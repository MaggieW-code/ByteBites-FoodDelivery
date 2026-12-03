import type { InputHTMLAttributes } from "react";
import { joinClassNames } from "../lib/joinClassNames";
import * as styles from "./Field.module.css";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  error?: string | null;
};

/** A labelled input. An error marks the input invalid and is read out with it. */
export function Field({ id, label, error, className, ...inputProps }: FieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className={joinClassNames(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>{label}</label>
      <input
        id={id}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && <p id={errorId} className={styles.error}>{error}</p>}
    </div>
  );
}
