import type { HTMLAttributes } from "react";
import { joinClassNames } from "../lib/joinClassNames";
import * as styles from "./Card.module.css";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "section" | "article" | "li";
};

/** A white, bordered, rounded box. `as` picks the element so the page stays semantic. */
export function Card({ as: Element = "div", className, ...rest }: CardProps) {
  return <Element className={joinClassNames(styles.card, className)} {...rest} />;
}
