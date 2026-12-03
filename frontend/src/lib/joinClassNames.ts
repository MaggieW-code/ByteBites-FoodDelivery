/** Joins the class names that are set, skipping empty, false, null and undefined ones. */
export function joinClassNames(...classNames: Array<string | false | null | undefined>): string {
  return classNames.filter(Boolean).join(" ");
}
