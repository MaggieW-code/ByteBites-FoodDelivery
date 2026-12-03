import type { ReactNode } from "react";
import * as styles from "./Badge.module.css";

export type BadgeTone = "success" | "neutral" | "primary";

type BadgeProps = {
  tone?: BadgeTone;
  children: ReactNode;
};

/** A small pill label, e.g. "Open" or "Sold out". The success tone adds a dot. */
export function Badge({ tone = "neutral", children }: BadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      {tone === "success" && <span aria-hidden="true" className={styles.dot} />}
      {children}
    </span>
  );
}
