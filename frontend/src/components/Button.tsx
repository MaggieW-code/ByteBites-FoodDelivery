import type { ButtonHTMLAttributes } from "react";
import { joinClassNames } from "../lib/joinClassNames";
import * as styles from "./Button.module.css";

/** link, linkMuted and linkDanger are text-only buttons for small inline actions (Edit, Remove). */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link" | "linkMuted" | "linkDanger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

/** Defaults to type="button" so a button inside a form never submits it by accident. */
export function Button({ variant = "primary", type = "button", className, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={joinClassNames(styles.button, styles[variant], className)}
      {...rest}
    />
  );
}
