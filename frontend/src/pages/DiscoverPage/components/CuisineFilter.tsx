import { joinClassNames } from "../../../lib/joinClassNames";
import * as styles from "./CuisineFilter.module.css";

type CuisineFilterProps = {
  options: string[];
  selected: string;
  onSelect: (cuisine: string) => void;
};

/** One toggle chip per cuisine plus "All" (selected = ""). */
export function CuisineFilter({ options, selected, onSelect }: CuisineFilterProps) {
  const chips = [{ value: "", label: "All" }, ...options.map((option) => ({ value: option, label: option }))];
  return (
    <div role="group" aria-label="Filter by cuisine" className={styles.group}>
      {chips.map(({ value, label }) => {
        const isSelected = value === selected;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={isSelected}
            className={joinClassNames(styles.chip, isSelected && styles.selected)}
            onClick={() => onSelect(value)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
