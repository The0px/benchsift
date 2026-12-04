import type { CSSProperties } from "react";

/*
 * A title whose letters drop in one after the other and squash as they land,
 * as the parts of the page's scene do. Pure CSS (globals.css): the delay of a
 * letter comes from its place in the title, so the server and the browser
 * write the same markup, and lib/motion.ts holds the letters still while the
 * title is off screen. The text stays one run of characters for search
 * engines and screen readers.
 */

/** Milliseconds between two letters, and the longest a whole title may take to start. */
const GAP = 30;
const LONGEST = 600;

export function TitleLetters({ text }: { text: string }) {
  const words = text.split(" ");
  const count = Array.from(text).length - words.length + 1;
  let letter = 0;
  return (
    <span className="title-letters" style={{ "--letter-gap": `${Math.min(GAP, Math.round(LONGEST / Math.max(count, 1)))}ms` } as CSSProperties}>
      {words.map((word, at) => (
        <span key={at}>
          <span className="title-word">
            {Array.from(word).map((char) => {
              const index = letter++;
              return <span key={index} className="title-letter" style={{ "--letter": index } as CSSProperties}>{char}</span>;
            })}
          </span>
          {at < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}
