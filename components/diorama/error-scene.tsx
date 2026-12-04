import type { ErrorKind } from "@/lib/error-kind";
import { Diorama } from "./diorama";
import { ERROR_SCENES } from "./scenes";

/** The scene of an error page (scenes/errors.ts): the status code in blocks, and the cat with what fits the error. Decorative. */
export function ErrorScene({ kind }: { kind: ErrorKind }) {
  return <Diorama load={ERROR_SCENES[kind]} className="error-scene hue-ramp" />;
}
