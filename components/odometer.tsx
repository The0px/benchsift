import type { CSSProperties } from "react";

/*
 * A headline figure whose digits roll into place like the wheels of a counter,
 * and roll again when the figure changes. Pure CSS (globals.css): the markup
 * is the same on the server and in the browser, and lib/motion.ts holds the
 * wheels still until the figure is seen. A string that is not a plain figure
 * (a name, a range, a date) is left as it is.
 *
 * A screen reader is given the figure whole; what a pointer selects and copies
 * is its digits, once.
 */

/** A number with an optional currency sign before it and a short unit after it. */
const FIGURE = /^\s*[$€£]?\d[\d\s,.]*\D{0,6}$/u;

export function Odometer({ text }: { text: string }) {
  if (!FIGURE.test(text)) return <>{text}</>;
  let wheel = 0;
  return (
    <span className="odometer">
      <span className="sr-only select-none">{text}</span>
      <span key={text} aria-hidden="true" className="odometer-wheels">
        {Array.from(text).map((char, index) => (
          char >= "0" && char <= "9"
            ? <span key={index} className="odometer-wheel" data-digit={char} style={{ "--wheel": wheel++ } as CSSProperties}>{char}</span>
            : char
        ))}
      </span>
    </span>
  );
}
