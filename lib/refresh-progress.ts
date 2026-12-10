import "@tanstack/react-start/server-only";

/*
 * Plain progress lines of a catalogue refresh ("FrontierMath: scores
 * received"), for the person running it: the cron script prints them as they
 * come. The application logs keep the detailed events.
 */
type ProgressListener = (message: string) => void;
const listeners = new Set<ProgressListener>();

export function reportProgress(message: string): void {
  for (const listener of listeners) {
    try { listener(message); } catch { /* A closed stream never stops the refresh. */ }
  }
}

export function watchProgress(listener: ProgressListener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
