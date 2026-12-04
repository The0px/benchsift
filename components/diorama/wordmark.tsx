import { Diorama } from "./diorama";
import { WORDMARK } from "./scenes";

/** The footer's wordmark in blocks (scenes/wordmark.ts). Decorative: the brand's name is in the footer's link. */
export function Wordmark() {
  return <Diorama load={WORDMARK} className="wordmark hue-ramp" />;
}
